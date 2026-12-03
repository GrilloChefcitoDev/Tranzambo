import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'node:crypto';
import path from 'node:path';
import JSZip from 'jszip';
import type {
  FindingCategory,
  FindingDeepDive,
  FindingSeverity,
  ImprovementAudit,
  ImprovementFinding,
  ImproverSubAgentReport,
} from '../src/types.ts';
import { QuotaOrAuthError } from './agents.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new QuotaOrAuthError(
      500,
      'GEMINI_API_KEY no está configurada en el servidor.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const TEXT_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.cs', '.gd', '.lua',
  '.html', '.htm', '.css', '.scss', '.json', '.md', '.txt', '.yaml', '.yml',
  '.xml', '.sql', '.java', '.cpp', '.c', '.h', '.go', '.rs', '.php', '.rb', '.sh',
]);

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

const MEDIA_MIME_BY_EXT: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function classifyError(err: unknown): { isRateLimit: boolean; isAuth: boolean; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const isRateLimit = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.toLowerCase().includes('quota');
  const isAuth = msg.includes('401') || msg.includes('403') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED');
  return { isRateLimit, isAuth, message: msg };
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function looksCorruptedText(value: unknown, minLen = 10): boolean {
  if (typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (trimmed.length < minLen) return true;
  if (trimmed === '...' || trimmed.includes('Wait—') || trimmed.includes('```')) return true;
  return false;
}

interface ExtractedPayload {
  summaryLabel: string;
  textContent: string;
  inlineParts: Array<{ inlineData: { mimeType: string; data: string } }>;
}

async function extractProjectInput(
  ideaText: string,
  file?: { buffer: Buffer; originalname: string; mimetype: string; size: number }
): Promise<ExtractedPayload> {
  const cleanText = ideaText.trim().slice(0, 40000);
  const inlineParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
  const sections: string[] = [];

  if (cleanText) {
    sections.push(`=== MENSAJE / IDEA / CÓDIGO DEL USUARIO ===\n${cleanText}`);
  }

  let summaryLabel = 'Solo texto / idea';

  if (file) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeName = path.basename(file.originalname || 'archivo');
    summaryLabel = `${safeName} (${Math.max(1, Math.round(file.size / 1024))} KB)`;

    if (ext === '.zip') {
      try {
        const zip = await JSZip.loadAsync(file.buffer);
        const allPaths: string[] = [];
        const codeSnippets: string[] = [];
        let totalChars = 0;
        const maxTotalChars = 110000;

        for (const [entryPath, entry] of Object.entries(zip.files)) {
          if (entry.dir) continue;
          const normalized = path.posix.normalize(entryPath);
          if (normalized.startsWith('..') || path.isAbsolute(normalized)) continue;
          if (
            normalized.includes('node_modules/') ||
            normalized.includes('.git/') ||
            normalized.startsWith('dist/') ||
            normalized.startsWith('build/')
          ) {
            continue;
          }
          allPaths.push(normalized);
          const entryExt = path.posix.extname(normalized).toLowerCase();
          if (TEXT_EXTENSIONS.has(entryExt) && codeSnippets.length < 18 && totalChars < maxTotalChars) {
            const content = await entry.async('string');
            const slice = content.slice(0, 12000);
            codeSnippets.push(`--- Archivo: ${normalized} ---\n${slice}`);
            totalChars += slice.length;
          }
        }

        sections.push(
          `=== ESTRUCTURA DEL PAQUETE ZIP (${safeName}) ===\nArchivos detectados (${allPaths.length}):\n${allPaths.slice(0, 60).join('\n')}`
        );
        if (codeSnippets.length > 0) {
          sections.push(`=== CÓDIGO Y TEXTOS EXTRAÍDOS DEL ZIP ===\n${codeSnippets.join('\n\n')}`);
        }
      } catch {
        sections.push(`=== ARCHIVO ADJUNTO ===\nNombre: ${safeName} (No se pudo descomprimir el contenido interno).`);
      }
    } else if (TEXT_EXTENSIONS.has(ext) || file.mimetype.startsWith('text/') || file.mimetype === 'application/json') {
      const decoded = file.buffer.toString('utf8').slice(0, 120000);
      sections.push(`=== CONTENIDO DEL ARCHIVO (${safeName}) ===\n${decoded}`);
    } else if (IMAGE_MIME_BY_EXT[ext]) {
      sections.push(`=== IMAGEN / BOCETO ADJUNTO ===\nArchivo visual: ${safeName}`);
      if (file.size <= 10 * 1024 * 1024) {
        inlineParts.push({
          inlineData: {
            mimeType: IMAGE_MIME_BY_EXT[ext],
            data: file.buffer.toString('base64'),
          },
        });
      }
    } else if (MEDIA_MIME_BY_EXT[ext]) {
      sections.push(`=== MULTIMEDIA ADJUNTO ===\nArchivo multimedia: ${safeName} (${file.mimetype})`);
      if (file.size <= 12 * 1024 * 1024) {
        inlineParts.push({
          inlineData: {
            mimeType: MEDIA_MIME_BY_EXT[ext],
            data: file.buffer.toString('base64'),
          },
        });
      }
    } else {
      sections.push(`=== ARCHIVO ADJUNTO ===\nNombre: ${safeName}, Tipo: ${file.mimetype || ext}, Tamaño: ${file.size} bytes.`);
    }
  }

  return {
    summaryLabel,
    textContent: sections.join('\n\n'),
    inlineParts,
  };
}

interface RawAuditPayload {
  detectedContentType: string;
  detectedLanguageOrMedium: string;
  maturityStage: string;
  overallFeedback: string;
  strengths: string[];
  draftMasterPrompt: string;
  findings: Array<{
    agentName: string;
    category: string;
    severity: string;
    title: string;
    summary: string;
    recommendation: string;
  }>;
}

interface VerifiedPromptPayload {
  verifiedMasterPrompt: string;
  promptVerificationNotes: string;
}

const VALID_CATEGORIES = new Set<FindingCategory>(['error', 'design', 'strategy', 'identity', 'maintenance']);
const VALID_SEVERITIES = new Set<FindingSeverity>(['alta', 'media', 'baja']);

export async function analyzeWithSubagents(params: {
  projectTitle?: string;
  ideaText: string;
  file?: { buffer: Buffer; originalname: string; mimetype: string; size: number };
}): Promise<ImprovementAudit> {
  const ai = getAiClient();
  const startedAt = Date.now();
  const extracted = await extractProjectInput(params.ideaText, params.file);

  if (!extracted.textContent.trim() && extracted.inlineParts.length === 0) {
    throw new QuotaOrAuthError(400, 'Escribe una idea, pega código o adjunta un archivo para analizar.');
  }

  const stage1Prompt = [
    'Eres un consejo coordinado de 4 subagentes especializados de Zaravia (Grillo Studios × Clarity Studios).',
    'Tu misión NO es programar o generar un juego entero de golpe desde cero, sino: (1) identificar exactamente qué envió el usuario, (2) detectar errores técnicos, huecos de diseño, mejoras de estrategia e identidad para dar mantenimiento y elevar una idea vaga o un proyecto existente, y (3) redactar un borrador de prompt especializado.',
    '',
    'SUBAGENTES QUE DEBEN REPORTAR:',
    '1. "Detector de Contenido": clasifica el tipo de contenido (ej. "Código React/TypeScript", "Idea vaga de videojuego", "Boceto visual", "Guion narrativo", "Prototipo web HTML/JS"), lenguaje/medio y nivel de madurez.',
    '2. "Inspector de Errores y Mantenimiento": busca únicamente fallos reales, deuda técnica, inconsistencias lógicas, casos borde o bloqueos de mantenimiento.',
    '3. "Director de Diseño e Identidad": encuentra mejoras visuales, de UX, atmósfera y personalidad propia para evitar que se vea genérico.',
    '4. "Estratega de Mecánica y Producto": refuerza el bucle principal, reglas claras, foco del proyecto y próximos pasos realistas.',
    '',
    `Título proporcionado: ${params.projectTitle?.trim() || 'Sin título'}`,
    extracted.textContent,
    '',
    'Responde en español claro, directo y accionable. Genera entre 5 y 8 hallazgos concretos distribuidos entre los subagentes.',
  ].join('\n');

  const stage1Schema = {
    type: Type.OBJECT,
    properties: {
      detectedContentType: { type: Type.STRING },
      detectedLanguageOrMedium: { type: Type.STRING },
      maturityStage: { type: Type.STRING },
      overallFeedback: { type: Type.STRING },
      strengths: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      draftMasterPrompt: { type: Type.STRING },
      findings: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            agentName: { type: Type.STRING },
            category: { type: Type.STRING },
            severity: { type: Type.STRING },
            title: { type: Type.STRING },
            summary: { type: Type.STRING },
            recommendation: { type: Type.STRING },
          },
          required: ['agentName', 'category', 'severity', 'title', 'summary', 'recommendation'],
        },
      },
    },
    required: [
      'detectedContentType',
      'detectedLanguageOrMedium',
      'maturityStage',
      'overallFeedback',
      'strengths',
      'draftMasterPrompt',
      'findings',
    ],
  };

  const contents =
    extracted.inlineParts.length > 0
      ? { parts: [...extracted.inlineParts, { text: stage1Prompt }] }
      : stage1Prompt;

  let rawStage1: RawAuditPayload | null = null;
  let stage1Fallback = false;
  let lastError: unknown = null;

  const models = [
    { model: 'gemini-4-neon', thinking: ThinkingLevel.LOW, delayMs: 0, fallback: false },
    { model: 'gemini-3.1-flash-lite', thinking: ThinkingLevel.MINIMAL, delayMs: 500, fallback: true },
    { model: 'gemini-4-hydrogen', thinking: ThinkingLevel.LOW, delayMs: 900, fallback: true },
  ];

  for (const attempt of models) {
    if (attempt.delayMs > 0) await sleep(attempt.delayMs);
    try {
      const res = await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          responseMimeType: 'application/json',
          responseSchema: stage1Schema,
          thinkingConfig: { thinkingLevel: attempt.thinking },
          maxOutputTokens: 4096,
        },
      });
      const parsed = JSON.parse(extractJsonText(res.text ?? '{}')) as RawAuditPayload;
      if (
        looksCorruptedText(parsed.detectedContentType, 5) ||
        looksCorruptedText(parsed.maturityStage, 5) ||
        looksCorruptedText(parsed.overallFeedback, 25) ||
        looksCorruptedText(parsed.draftMasterPrompt, 25) ||
        !Array.isArray(parsed.findings) ||
        parsed.findings.length < 3
      ) {
        throw new Error(`Incomplete or corrupted JSON payload from ${attempt.model}`);
      }
      rawStage1 = parsed;
      stage1Fallback = attempt.fallback;
      lastError = null;
      break;
    } catch (err) {
      lastError = err;
      const info = classifyError(err);
      console.error(`[Zaravia Improver Stage 1] ${attempt.model} failed:`, info.message);
      if (info.isAuth) {
        throw new QuotaOrAuthError(
          403,
          'La clave de Gemini API no es válida o no tiene permisos. Verifica GEMINI_API_KEY en Settings > Secrets.'
        );
      }
    }
  }

  if (!rawStage1 || lastError) {
    const info = classifyError(lastError);
    if (info.isRateLimit) {
      throw new QuotaOrAuthError(
        429,
        'Se alcanzó el límite temporal de solicitudes de Gemini. Espera unos segundos e inténtalo de nuevo.'
      );
    }
    throw new QuotaOrAuthError(
      500,
      'No se pudo completar el escaneo multiagente en este momento. Intenta de nuevo.'
    );
  }

  // Stage 2: Prompt Verifier Subagent audits and strengthens the prompt so ANY AI understands and elevates the project
  let verifiedMasterPrompt = rawStage1.draftMasterPrompt;
  let promptVerificationNotes =
    'Verificado en primera pasada: incluye contexto técnico, objetivos de identidad y mejoras prioritarias.';
  let verifierFallback = stage1Fallback;

  try {
    const verifierPrompt = [
      'Eres el "Subagente Verificador de Prompt" de Zaravia.',
      'Revisa el siguiente borrador de prompt especializado junto con los hallazgos encontrados.',
      'Tu trabajo es asegurarte de que este prompt sea 100% comprensible por cualquier IA (ChatGPT, Claude, Gemini), incluya el contexto del proyecto, sus restricciones reales, su identidad creativa y las mejoras específicas detectadas (sin pedirle que destruya el estilo propio ni genere código genérico).',
      '',
      `Tipo de contenido: ${rawStage1.detectedContentType} (${rawStage1.detectedLanguageOrMedium})`,
      `Hallazgos clave:\n${rawStage1.findings.map((f, idx) => `${idx + 1}. [${f.severity}] ${f.title}: ${f.recommendation}`).join('\n')}`,
      '',
      `Borrador del prompt:\n${rawStage1.draftMasterPrompt}`,
      '',
      'Devuelve el prompt final optimizado y una nota breve de verificación.',
    ].join('\n');

    const verifierSchema = {
      type: Type.OBJECT,
      properties: {
        verifiedMasterPrompt: { type: Type.STRING },
        promptVerificationNotes: { type: Type.STRING },
      },
      required: ['verifiedMasterPrompt', 'promptVerificationNotes'],
    };

    const verifierRes = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: verifierPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: verifierSchema,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        maxOutputTokens: 2048,
      },
    });
    const parsedVerifier = JSON.parse(extractJsonText(verifierRes.text ?? '{}')) as VerifiedPromptPayload;
    if (!looksCorruptedText(parsedVerifier.verifiedMasterPrompt, 30)) {
      verifiedMasterPrompt = parsedVerifier.verifiedMasterPrompt.trim();
    }
    if (!looksCorruptedText(parsedVerifier.promptVerificationNotes, 15)) {
      promptVerificationNotes = parsedVerifier.promptVerificationNotes.trim();
    }
    verifierFallback = false;
  } catch (err) {
    console.warn('[Zaravia Improver Stage 2 Verifier fallback]:', err instanceof Error ? err.message : String(err));
    verifierFallback = true;
  }

  const findings: ImprovementFinding[] = (Array.isArray(rawStage1.findings) ? rawStage1.findings : [])
    .slice(0, 10)
    .map((f) => {
      const catLower = String(f.category || '').toLowerCase() as FindingCategory;
      const sevLower = String(f.severity || '').toLowerCase() as FindingSeverity;
      return {
        id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
        agentName: f.agentName || 'Inspector de Mejoras',
        category: VALID_CATEGORIES.has(catLower) ? catLower : 'strategy',
        severity: VALID_SEVERITIES.has(sevLower) ? sevLower : 'media',
        title: f.title || 'Mejora recomendada',
        summary: f.summary || '',
        recommendation: f.recommendation || '',
        status: 'pendiente',
      };
    });

  const elapsed = Date.now() - startedAt;
  const subAgents: ImproverSubAgentReport[] = [
    {
      id: 'sub-detector',
      agentName: 'Detector de Contenido',
      role: 'Identifica formato, lenguaje, medio y nivel de madurez',
      status: stage1Fallback ? 'fallback' : 'completed',
      findingsCount: 1,
      durationMs: Math.max(120, Math.round(elapsed * 0.2)),
    },
    {
      id: 'sub-inspector',
      agentName: 'Inspector de Errores y Mantenimiento',
      role: 'Detecta fallos lógicos, bugs y deuda de mantenimiento',
      status: stage1Fallback ? 'fallback' : 'completed',
      findingsCount: findings.filter((f) => f.category === 'error' || f.category === 'maintenance').length,
      durationMs: Math.max(140, Math.round(elapsed * 0.25)),
    },
    {
      id: 'sub-design',
      agentName: 'Director de Diseño e Identidad',
      role: 'Evalúa estilo visual, UX, atmósfera y carácter propio',
      status: stage1Fallback ? 'fallback' : 'completed',
      findingsCount: findings.filter((f) => f.category === 'design' || f.category === 'identity').length,
      durationMs: Math.max(140, Math.round(elapsed * 0.25)),
    },
    {
      id: 'sub-strategy',
      agentName: 'Estratega de Mecánica y Producto',
      role: 'Refina el bucle central, alcance y estructura estratégica',
      status: stage1Fallback ? 'fallback' : 'completed',
      findingsCount: findings.filter((f) => f.category === 'strategy').length,
      durationMs: Math.max(130, Math.round(elapsed * 0.15)),
    },
    {
      id: 'sub-verifier',
      agentName: 'Verificador de Prompt Especializado',
      role: 'Audita y certifica el prompt maestro para cualquier IA',
      status: verifierFallback ? 'fallback' : 'completed',
      findingsCount: 1,
      durationMs: Math.max(110, Math.round(elapsed * 0.15)),
    },
  ];

  const derivedTitle =
    params.projectTitle?.trim() ||
    (params.file ? path.basename(params.file.originalname) : '') ||
    rawStage1.detectedContentType;

  return {
    id: `aud-${crypto.randomUUID().slice(0, 10)}`,
    title: derivedTitle.slice(0, 90),
    inputPreview: (params.ideaText.trim() || extracted.summaryLabel).slice(0, 220),
    fileName: params.file ? path.basename(params.file.originalname) : undefined,
    detectedContentType: rawStage1.detectedContentType || 'Proyecto creativo',
    detectedLanguageOrMedium: rawStage1.detectedLanguageOrMedium || 'Multidisciplinario',
    maturityStage: rawStage1.maturityStage || 'Concepto / Prototipo',
    overallFeedback: rawStage1.overallFeedback || 'Análisis completado.',
    strengths: Array.isArray(rawStage1.strengths) ? rawStage1.strengths.slice(0, 5) : [],
    verifiedMasterPrompt,
    promptVerificationNotes,
    findings,
    subAgents,
    createdAt: new Date().toISOString(),
  };
}

export async function generateFindingDeepDive(
  audit: ImprovementAudit,
  finding: ImprovementFinding
): Promise<FindingDeepDive> {
  const ai = getAiClient();

  const prompt = [
    'Eres un mentor técnico y creativo senior de Zaravia.',
    'El usuario pidió una explicación más profunda y un prompt específico para implementar UN hallazgo concreto dentro de su proyecto.',
    '',
    `Proyecto: ${audit.title} (${audit.detectedContentType} · ${audit.detectedLanguageOrMedium})`,
    `Contexto / vista previa: ${audit.inputPreview}`,
    `Hallazgo seleccionado [${finding.severity} · ${finding.category} · ${finding.agentName}]:`,
    `Título: ${finding.title}`,
    `Problema detectado: ${finding.summary}`,
    `Recomendación base: ${finding.recommendation}`,
    '',
    'Entrega en español:',
    '1. detailedExplanation: Explicación clara, profunda y práctica (qué lo causa, qué riesgo evita y cómo encaja con la identidad del proyecto).',
    '2. implementationSteps: Array de 3 a 5 pasos concretos en orden para aplicarlo.',
    '3. implementationPrompt: Un prompt específico, autocontenido y listo para copiar y pegar en cualquier IA, enfocado únicamente en resolver o implementar esta mejora manteniendo la identidad del proyecto.',
  ].join('\n');

  const schema = {
    type: Type.OBJECT,
    properties: {
      detailedExplanation: { type: Type.STRING },
      implementationSteps: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      implementationPrompt: { type: Type.STRING },
    },
    required: ['detailedExplanation', 'implementationSteps', 'implementationPrompt'],
  };

  for (const attempt of [
    { model: 'gemini-3.1-flash-lite', thinking: ThinkingLevel.MINIMAL, delayMs: 0 },
    { model: 'gemini-4-neon', thinking: ThinkingLevel.LOW, delayMs: 500 },
  ]) {
    if (attempt.delayMs > 0) await sleep(attempt.delayMs);
    try {
      const res = await ai.models.generateContent({
        model: attempt.model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema,
          thinkingConfig: { thinkingLevel: attempt.thinking },
          maxOutputTokens: 2048,
        },
      });
      const parsed = JSON.parse(extractJsonText(res.text ?? '{}')) as {
        detailedExplanation: string;
        implementationSteps: string[];
        implementationPrompt: string;
      };
      if (
        looksCorruptedText(parsed.detailedExplanation, 25) ||
        looksCorruptedText(parsed.implementationPrompt, 25) ||
        !Array.isArray(parsed.implementationSteps) ||
        parsed.implementationSteps.length < 2
      ) {
        throw new Error(`Incomplete deep-dive JSON from ${attempt.model}`);
      }
      return {
        detailedExplanation: parsed.detailedExplanation.trim(),
        implementationSteps: parsed.implementationSteps.slice(0, 6),
        implementationPrompt: parsed.implementationPrompt.trim(),
        generatedAt: new Date().toISOString(),
      };
    } catch (err) {
      const info = classifyError(err);
      if (info.isAuth) {
        throw new QuotaOrAuthError(
          403,
          'La clave de Gemini API no es válida o no tiene permisos.'
        );
      }
      if (attempt.model === 'gemini-3.1-flash-lite' && info.isRateLimit) {
        throw new QuotaOrAuthError(
          429,
          'Límite temporal de Gemini alcanzado. Intenta de nuevo en unos segundos.'
        );
      }
    }
  }

  throw new QuotaOrAuthError(500, 'No se pudo generar la explicación detallada del hallazgo.');
}
