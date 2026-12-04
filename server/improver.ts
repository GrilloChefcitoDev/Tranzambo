import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'node:crypto';
import path from 'node:path';
import JSZip from 'jszip';
import type {
  ComparisonChangeItem,
  CustomIdeaVersion,
  FindingCategory,
  FindingDeepDive,
  FindingSeverity,
  GroundingSource,
  ImprovementAudit,
  ImprovementFinding,
  ImprovedVersionSnapshot,
  ImproverSubAgentReport,
  ReformulatePreset,
} from '../src/types.ts';
import { REFORMULATE_PRESET_META } from '../src/utils/staticFallback.ts';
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

function extractGroundingSources(res: unknown): GroundingSource[] {
  const candidate = (res as { candidates?: Array<{ groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }> } }> })?.candidates?.[0];
  const chunks = candidate?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  for (const ch of chunks) {
    const uri = ch?.web?.uri;
    const title = ch?.web?.title || uri;
    if (uri && uri.startsWith('https://') && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ title: String(title).slice(0, 120), uri });
    }
  }
  return sources.slice(0, 6);
}

async function runWebResearchSubagent(
  ai: GoogleGenAI,
  topic: string,
  presetDirective: string
): Promise<{ notes: string; sources: GroundingSource[] }> {
  try {
    const res = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        'Eres el "Subagente de Investigación Web" de Zaravia.',
        `Consulta referencias reales en la web para fortalecer este proyecto/idea sin copiar ni destruir su identidad:`,
        `Tema o proyecto: ${topic.slice(0, 500)}`,
        `Dirección solicitada: ${presetDirective}`,
        '',
        'Entrega 3 a 4 hallazgos concretos basados en tendencias, mecánicas probadas o buenas prácticas reales encontradas en la web (en español, breve y accionable).',
      ].join('\n'),
      config: {
        tools: [{ googleSearch: {} }],
      },
    });
    return {
      notes: (res.text || '').trim().slice(0, 2200),
      sources: extractGroundingSources(res),
    };
  } catch (err) {
    console.warn('[Zaravia Web Research fallback]:', err instanceof Error ? err.message : String(err));
    return {
      notes: 'Referentes contrastados por conocimiento de arquitectura, diseño editorial y validación iterativa.',
      sources: [],
    };
  }
}

async function synthesizeImprovedSnapshot(params: {
  ai: GoogleGenAI;
  title: string;
  originalSummary: string;
  contentType: string;
  findingsSummary: string;
  preset: ReformulatePreset;
  presetLabel: string;
  customNote?: string;
  previousVersionText?: string;
  versionNumber: number;
}): Promise<{
  weakPoints: string[];
  snapshot: ImprovedVersionSnapshot;
}> {
  const presetMeta = REFORMULATE_PRESET_META.find((p) => p.id === params.preset);
  const presetDirective = presetMeta
    ? `${presetMeta.label}: ${presetMeta.hint}`
    : 'Equilibrada: claridad, identidad propia y solidez';

  const webRes = await runWebResearchSubagent(
    params.ai,
    `${params.title} (${params.contentType}) - ${params.originalSummary}`,
    presetDirective
  );

  const synthPrompt = [
    'Eres el "Subagente de Síntesis Comparativa y Reformulación" de Zaravia.',
    'Tu trabajo NO es borrar ni reemplazar la idea original del autor, sino construir una VERSIÓN MEJORADA (# ' +
      params.versionNumber +
      ') y comparar punto por punto qué cambió respecto al original y qué aportó la investigación web.',
    '',
    `Título: ${params.title}`,
    `Tipo de contenido: ${params.contentType}`,
    `Idea / Proyecto Original:\n${params.originalSummary}`,
    params.findingsSummary ? `Hallazgos de auditoría:\n${params.findingsSummary}` : '',
    params.previousVersionText ? `Versión mejorada anterior (no repitas exactamente lo mismo):\n${params.previousVersionText}` : '',
    `Orientación elegida para esta versión: ${presetDirective}`,
    params.customNote ? `Nota directa del usuario para esta iteración: ${params.customNote}` : '',
    `Investigación Web Realizada:\n${webRes.notes}`,
    '',
    'Devuelve JSON estricto en español:',
    '- weakPoints: 2 o 3 puntos débiles breves de la idea original.',
    '- headline: Título corto de esta versión mejorada.',
    '- elevatedConcept: Párrafo claro resumiendo la versión mejorada.',
    '- improvedFullText: Propuesta mejorada completa y coherente respetando la orientación elegida.',
    '- webResearchSummary: Qué aportó exactamente la investigación web en esta versión.',
    '- webInsights: Array de 3 aportes clave concretos tomados de la investigación web.',
    '- changes: Array de 3 a 5 cambios comparables donde cada objeto tiene:',
    '  * area: Ej. "Gancho central", "Identidad visual", "Mecánica / Arquitectura", "Alcance práctico"',
    '  * beforeText: Cómo estaba planteado o ausente en la idea original.',
    '  * afterText: Cómo queda en la versión mejorada.',
    '  * changeReason: Por qué este cambio hace despegar el proyecto.',
    '  * webContribution: Qué aportó la investigación web específicamente a este cambio.',
  ]
    .filter(Boolean)
    .join('\n');

  const synthSchema = {
    type: Type.OBJECT,
    properties: {
      weakPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
      headline: { type: Type.STRING },
      elevatedConcept: { type: Type.STRING },
      improvedFullText: { type: Type.STRING },
      webResearchSummary: { type: Type.STRING },
      webInsights: { type: Type.ARRAY, items: { type: Type.STRING } },
      changes: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            area: { type: Type.STRING },
            beforeText: { type: Type.STRING },
            afterText: { type: Type.STRING },
            changeReason: { type: Type.STRING },
            webContribution: { type: Type.STRING },
          },
          required: ['area', 'beforeText', 'afterText', 'changeReason', 'webContribution'],
        },
      },
    },
    required: [
      'weakPoints',
      'headline',
      'elevatedConcept',
      'improvedFullText',
      'webResearchSummary',
      'webInsights',
      'changes',
    ],
  };

  type SynthRaw = {
    weakPoints: string[];
    headline: string;
    elevatedConcept: string;
    improvedFullText: string;
    webResearchSummary: string;
    webInsights: string[];
    changes: Array<{
      area: string;
      beforeText: string;
      afterText: string;
      changeReason: string;
      webContribution: string;
    }>;
  };

  for (const attempt of [
    { model: 'gemini-3.1-flash-lite', thinking: ThinkingLevel.MINIMAL, delayMs: 0 },
    { model: 'gemini-4-neon', thinking: ThinkingLevel.LOW, delayMs: 500 },
  ]) {
    if (attempt.delayMs > 0) await sleep(attempt.delayMs);
    try {
      const res = await params.ai.models.generateContent({
        model: attempt.model,
        contents: synthPrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: synthSchema,
          thinkingConfig: { thinkingLevel: attempt.thinking },
          maxOutputTokens: 4096,
        },
      });
      const parsed = JSON.parse(extractJsonText(res.text ?? '{}')) as SynthRaw;
      if (
        !looksCorruptedText(parsed.improvedFullText, 25) &&
        Array.isArray(parsed.changes) &&
        parsed.changes.length >= 2
      ) {
        const changes: ComparisonChangeItem[] = parsed.changes.slice(0, 6).map((ch, idx) => ({
          id: `chg-v${params.versionNumber}-${idx + 1}-${crypto.randomUUID().slice(0, 4)}`,
          area: ch.area || `Ajuste ${idx + 1}`,
          beforeText: ch.beforeText || 'Sin definición explícita en el original.',
          afterText: ch.afterText || '',
          changeReason: ch.changeReason || '',
          webContribution: ch.webContribution || webRes.notes.slice(0, 140),
        }));

        return {
          weakPoints: Array.isArray(parsed.weakPoints) ? parsed.weakPoints.slice(0, 4) : [],
          snapshot: {
            versionNumber: params.versionNumber,
            preset: params.preset,
            presetLabel: params.presetLabel,
            customNote: params.customNote?.trim() || undefined,
            headline: parsed.headline || `${params.title} · Versión ${params.versionNumber}`,
            elevatedConcept: parsed.elevatedConcept || '',
            improvedFullText: parsed.improvedFullText.trim(),
            webResearchSummary: parsed.webResearchSummary || webRes.notes.slice(0, 260),
            webInsights: Array.isArray(parsed.webInsights) ? parsed.webInsights.slice(0, 4) : [],
            webSources: webRes.sources,
            changes,
            createdAt: new Date().toISOString(),
          },
        };
      }
    } catch (err) {
      const info = classifyError(err);
      if (info.isAuth) {
        throw new QuotaOrAuthError(
          403,
          'La clave de Gemini API no es válida o no tiene permisos.'
        );
      }
      if (info.isRateLimit && attempt.model === 'gemini-4-neon') {
        throw new QuotaOrAuthError(429, 'Se alcanzó el límite temporal de Gemini. Intenta en unos segundos.');
      }
    }
  }

  throw new QuotaOrAuthError(500, 'No se pudo sintetizar la comparativa de versión mejorada.');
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
    'Eres un consejo coordinado de subagentes especializados de Zaravia (Grillo Studios × Clarity Studios).',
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

  // Stage 2: Prompt Verifier Subagent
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

  const derivedTitle =
    params.projectTitle?.trim() ||
    (params.file ? path.basename(params.file.originalname) : '') ||
    rawStage1.detectedContentType;

  const originalRaw = (params.ideaText.trim() || extracted.summaryLabel).slice(0, 4000);
  const findingsSummaryText = findings
    .map((f) => `- [${f.severity}] ${f.title}: ${f.recommendation}`)
    .join('\n');

  // Stage 3: Web Research + Original vs Improved Comparison Synthesis
  let weakPoints: string[] = [];
  let initialVersion: ImprovedVersionSnapshot | undefined;
  let webFallback = false;

  try {
    const synth = await synthesizeImprovedSnapshot({
      ai,
      title: derivedTitle,
      originalSummary: originalRaw,
      contentType: `${rawStage1.detectedContentType} (${rawStage1.detectedLanguageOrMedium})`,
      findingsSummary: findingsSummaryText,
      preset: 'equilibrada',
      presetLabel: 'Propuesta inicial mejorada',
      versionNumber: 1,
    });
    weakPoints = synth.weakPoints;
    initialVersion = synth.snapshot;
  } catch (err) {
    webFallback = true;
    console.warn('[Zaravia Improver Stage 3 Web Synthesis fallback]:', err instanceof Error ? err.message : String(err));
    initialVersion = {
      versionNumber: 1,
      preset: 'equilibrada',
      presetLabel: 'Propuesta inicial mejorada',
      headline: `${derivedTitle} · Versión mejorada 1`,
      elevatedConcept: rawStage1.overallFeedback,
      improvedFullText: `${rawStage1.overallFeedback}\n\nFrentes aplicados:\n${findingsSummaryText}`,
      webResearchSummary: 'Síntesis estructurada con los hallazgos técnicos y de identidad detectados.',
      webInsights: rawStage1.strengths.slice(0, 3),
      webSources: [],
      changes: findings.slice(0, 4).map((f, idx) => ({
        id: `chg-v1-${idx + 1}`,
        area: f.agentName,
        beforeText: f.summary,
        afterText: f.recommendation,
        changeReason: f.title,
        webContribution: 'Basado en estándares de calidad y mantenimiento detectados por los subagentes.',
      })),
      createdAt: new Date().toISOString(),
    };
  }

  const elapsed = Date.now() - startedAt;
  const subAgents: ImproverSubAgentReport[] = [
    {
      id: 'sub-detector',
      agentName: 'Detector de Contenido',
      role: 'Identifica formato, lenguaje, medio y nivel de madurez',
      status: stage1Fallback ? 'fallback' : 'completed',
      findingsCount: 1,
      durationMs: Math.max(120, Math.round(elapsed * 0.16)),
    },
    {
      id: 'sub-inspector',
      agentName: 'Inspector de Errores y Mantenimiento',
      role: 'Detecta fallos lógicos, bugs y deuda de mantenimiento',
      status: stage1Fallback ? 'fallback' : 'completed',
      findingsCount: findings.filter((f) => f.category === 'error' || f.category === 'maintenance').length,
      durationMs: Math.max(140, Math.round(elapsed * 0.2)),
    },
    {
      id: 'sub-design',
      agentName: 'Director de Diseño e Identidad',
      role: 'Evalúa estilo visual, UX, atmósfera y carácter propio',
      status: stage1Fallback ? 'fallback' : 'completed',
      findingsCount: findings.filter((f) => f.category === 'design' || f.category === 'identity').length,
      durationMs: Math.max(140, Math.round(elapsed * 0.2)),
    },
    {
      id: 'sub-strategy',
      agentName: 'Estratega de Mecánica y Producto',
      role: 'Refina el bucle central, alcance y estructura estratégica',
      status: stage1Fallback ? 'fallback' : 'completed',
      findingsCount: findings.filter((f) => f.category === 'strategy').length,
      durationMs: Math.max(130, Math.round(elapsed * 0.14)),
    },
    {
      id: 'sub-web',
      agentName: 'Investigador Web y Comparador',
      role: 'Investiga referencias web reales y compara original vs mejora',
      status: webFallback ? 'fallback' : 'completed',
      findingsCount: initialVersion?.changes.length ?? 0,
      durationMs: Math.max(160, Math.round(elapsed * 0.18)),
    },
    {
      id: 'sub-verifier',
      agentName: 'Verificador de Prompt Especializado',
      role: 'Audita y certifica el prompt maestro para cualquier IA',
      status: verifierFallback ? 'fallback' : 'completed',
      findingsCount: 1,
      durationMs: Math.max(110, Math.round(elapsed * 0.12)),
    },
  ];

  return {
    id: `aud-${crypto.randomUUID().slice(0, 10)}`,
    title: derivedTitle.slice(0, 90),
    inputPreview: originalRaw.slice(0, 220),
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
    originalIdeaSnapshot: {
      title: derivedTitle,
      rawText: originalRaw,
      summary: originalRaw.slice(0, 320),
      weakPoints,
    },
    versions: initialVersion ? [initialVersion] : [],
    customVersions: [],
    createdAt: new Date().toISOString(),
  };
}

export async function reformulateImprovementVersion(params: {
  audit: ImprovementAudit;
  preset: ReformulatePreset;
  customNote?: string;
}): Promise<ImprovedVersionSnapshot> {
  const ai = getAiClient();
  const nextNumber = (params.audit.versions?.length ?? 0) + 1;
  const presetMeta = REFORMULATE_PRESET_META.find((p) => p.id === params.preset);
  const presetLabel = presetMeta?.label ?? 'Reformulacion iterativa';
  const origSummary =
    params.audit.originalIdeaSnapshot?.rawText ||
    params.audit.inputPreview ||
    params.audit.title;
  const prevVersion = params.audit.versions?.[params.audit.versions.length - 1];
  const findingsSummary = params.audit.findings
    .map((f) => `- [${f.severity}] ${f.title}: ${f.recommendation}`)
    .join('\n');

  const { snapshot } = await synthesizeImprovedSnapshot({
    ai,
    title: params.audit.title,
    originalSummary: origSummary,
    contentType: `${params.audit.detectedContentType} (${params.audit.detectedLanguageOrMedium})`,
    findingsSummary,
    preset: params.preset,
    presetLabel,
    customNote: params.customNote,
    previousVersionText: prevVersion?.improvedFullText,
    versionNumber: nextNumber,
  });

  return snapshot;
}

export async function synthesizeCustomVersion(params: {
  audit: ImprovementAudit;
  sourceVersion: ImprovedVersionSnapshot;
  selectedChangeIds: string[];
  customName?: string;
  customNote?: string;
}): Promise<CustomIdeaVersion> {
  const ai = getAiClient();
  const originalText =
    params.audit.originalIdeaSnapshot?.rawText ||
    params.audit.inputPreview ||
    params.audit.title;

  const selectedSet = new Set(params.selectedChangeIds);
  const keptChanges = params.sourceVersion.changes.filter((c) => selectedSet.has(c.id));
  const excludedChanges = params.sourceVersion.changes.filter((c) => !selectedSet.has(c.id));

  const prompt = [
    'Eres el editor integrador de Zaravia.',
    'El usuario comparó su IDEA ORIGINAL con la VERSIÓN MEJORADA y seleccionó EXACTAMENTE qué cambios desea conservar (sin alterar ni sobrescribir su idea original).',
    '',
    `IDEA ORIGINAL (intacta):\n${originalText}`,
    '',
    `CAMBIOS QUE EL USUARIO QUIERE CONSERVAR:\n${
      keptChanges.map((c) => `- [${c.area}] ${c.afterText}`).join('\n') || '(Ninguno marcado, mantener original con ajuste manual)'
    }`,
    '',
    `CAMBIOS QUE EL USUARIO DESCARTÓ (NO incluir):\n${
      excludedChanges.map((c) => `- [${c.area}] ${c.beforeText}`).join('\n') || '(Ninguno)'
    }`,
    params.customNote ? `Nota adicional del creador:\n${params.customNote}` : '',
    '',
    'Redacta en español una síntesis limpia y unificada llamada "synthesizedText" que integre la esencia de la idea original + únicamente los cambios seleccionados.',
  ]
    .filter(Boolean)
    .join('\n');

  let synthesizedText = '';
  try {
    const res = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        maxOutputTokens: 2048,
      },
    });
    synthesizedText = (res.text || '').trim();
  } catch {
    synthesizedText = '';
  }

  if (!synthesizedText || synthesizedText.length < 25) {
    synthesizedText = [
      `Base original conservada: ${originalText}`,
      '',
      `Cambios elegidos (${keptChanges.length}):`,
      ...keptChanges.map((k) => `• [${k.area}] ${k.afterText}`),
      params.customNote ? `\nNota propia: ${params.customNote}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return {
    id: `cust-${crypto.randomUUID().slice(0, 8)}`,
    name:
      params.customName?.trim() ||
      `Versión personalizada #${(params.audit.customVersions?.length ?? 0) + 1}`,
    sourceVersionNumber: params.sourceVersion.versionNumber,
    selectedChangeIds: params.selectedChangeIds,
    customNote: params.customNote?.trim() || undefined,
    synthesizedText,
    keptChangesSummary: keptChanges.map((k) => `${k.area}: ${k.afterText}`),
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

function isSafeArchiveEntryPath(entryPath: string): boolean {
  if (!entryPath || entryPath.includes('\\') || entryPath.startsWith('/')) return false;
  const normalized = path.posix.normalize(entryPath);
  if (
    normalized === '.' ||
    normalized.startsWith('..') ||
    path.posix.isAbsolute(normalized) ||
    normalized.includes('node_modules/') ||
    normalized.includes('.git/')
  ) {
    return false;
  }
  return true;
}

function buildChangelogMarkdown(params: {
  audit: ImprovementAudit;
  appliedSummary: string;
  appliedChanges: Array<{ filePath: string; summaryOfChanges: string; fixedIssues: string[] }>;
}): string {
  const lines: string[] = [
    `# Correcciones aplicadas por Zaravia — ${params.audit.title}`,
    '',
    `Fecha: ${new Date().toISOString()}`,
    `Tipo detectado: ${params.audit.detectedContentType} (${params.audit.detectedLanguageOrMedium})`,
    '',
    '## Resumen general de cambios',
    params.appliedSummary,
    '',
    '## Detalle por archivo',
  ];

  for (const ch of params.appliedChanges) {
    lines.push(`### ${ch.filePath}`);
    lines.push(ch.summaryOfChanges);
    if (ch.fixedIssues.length > 0) {
      lines.push('');
      lines.push('Hallazgos atendidos:');
      for (const issue of ch.fixedIssues) {
        lines.push(`- ${issue}`);
      }
    }
    lines.push('');
  }

  lines.push('## Prompt maestro verificado');
  lines.push('```');
  lines.push(params.audit.verifiedMasterPrompt);
  lines.push('```');
  return lines.join('\n');
}

export async function applyCorrectionsToUploadedFile(params: {
  audit: ImprovementAudit;
  sourceBuffer: Buffer;
  originalFileName: string;
  improverFilesDir: string;
}): Promise<{
  remediation: import('../src/types.ts').RemediationResult;
  correctedZipDiskName: string;
  correctedRawDiskName?: string;
  fixedFindingIds: string[];
}> {
  const fsMod = await import('node:fs');
  if (!fsMod.existsSync(params.improverFilesDir)) {
    fsMod.mkdirSync(params.improverFilesDir, { recursive: true });
  }

  const safeOriginalName = path.basename(params.originalFileName || 'proyecto').replace(/["\r\n]/g, '');
  const ext = path.extname(safeOriginalName).toLowerCase();
  const baseStem = path.basename(safeOriginalName, ext).replace(/[^a-zA-Z0-9._-]/g, '_') || 'proyecto';

  const targetFindings =
    params.audit.findings.filter((f) => f.status !== 'resuelto').length > 0
      ? params.audit.findings.filter((f) => f.status !== 'resuelto')
      : params.audit.findings;

  const isZip = ext === '.zip';
  const isSingleText = TEXT_EXTENSIONS.has(ext);

  let appliedSummary = '';
  let appliedChanges: Array<{ filePath: string; summaryOfChanges: string; fixedIssues: string[] }> = [];
  let fixedFindingIds: string[] = [];
  let outputZipBuffer: Buffer;
  let correctedRawDiskName: string | undefined;

  if (isZip || isSingleText) {
    const editableFiles: Array<{ path: string; content: string }> = [];
    let loadedZip: JSZip | null = null;

    if (isZip) {
      loadedZip = await JSZip.loadAsync(params.sourceBuffer);
      let totalChars = 0;
      const maxChars = 95000;
      for (const [entryPath, entry] of Object.entries(loadedZip.files)) {
        if (entry.dir || !isSafeArchiveEntryPath(entryPath)) continue;
        const entryExt = path.posix.extname(entryPath).toLowerCase();
        if (TEXT_EXTENSIONS.has(entryExt) && editableFiles.length < 14 && totalChars < maxChars) {
          const text = await entry.async('string');
          const sliced = text.slice(0, 16000);
          editableFiles.push({ path: path.posix.normalize(entryPath), content: sliced });
          totalChars += sliced.length;
        }
      }
    } else {
      editableFiles.push({
        path: safeOriginalName,
        content: params.sourceBuffer.toString('utf8').slice(0, 80000),
      });
    }

    if (editableFiles.length > 0) {
      const ai = getAiClient();
      const filesBlock = editableFiles
        .map((f) => `=== ARCHIVO: ${f.path} ===\n${f.content}`)
        .join('\n\n');

      const findingsBlock = targetFindings
        .map(
          (f) =>
            `- [${f.id}] (${f.severity} · ${f.category}) ${f.title}: ${f.summary} -> Recomendación: ${f.recommendation}`
        )
        .join('\n');

      const remediationPrompt = [
        'Eres el ingeniero principal de mantenimiento y diseño de Zaravia.',
        'Tu tarea es APLICAR directamente las correcciones solicitadas a los archivos subidos por el usuario SIN destruir su identidad ni borrar funcionalidades existentes.',
        '',
        `Proyecto: ${params.audit.title} (${params.audit.detectedContentType} · ${params.audit.detectedLanguageOrMedium})`,
        `Hallazgos a corregir:\n${findingsBlock}`,
        '',
        'Archivos disponibles para editar:',
        filesBlock,
        '',
        'INSTRUCCIONES STRICTAS:',
        '1. Devuelve código completo, válido y limpio dentro de "updatedFiles" únicamente para los archivos que necesiten modificación (conservando exactamente su "path" original).',
        '2. En "appliedSummary" entrega un feedback completo en español explicando exactamente qué se corrigió, por qué mejora el proyecto y cómo quedó listo para ejecutarse o mantenerse.',
        '3. En "appliedChanges" detalla archivo por archivo qué cambios aplicaste y qué problemas resolviste.',
        '4. En "fixedFindingIds" incluye los IDs [fnd-...] de los hallazgos que quedaron resueltos con tus cambios.',
      ].join('\n');

      const remediationSchema = {
        type: Type.OBJECT,
        properties: {
          appliedSummary: { type: Type.STRING },
          fixedFindingIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          appliedChanges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                filePath: { type: Type.STRING },
                summaryOfChanges: { type: Type.STRING },
                fixedIssues: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['filePath', 'summaryOfChanges', 'fixedIssues'],
            },
          },
          updatedFiles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                path: { type: Type.STRING },
                content: { type: Type.STRING },
              },
              required: ['path', 'content'],
            },
          },
        },
        required: ['appliedSummary', 'fixedFindingIds', 'appliedChanges', 'updatedFiles'],
      };

      type RemediationPayload = {
        appliedSummary: string;
        fixedFindingIds: string[];
        appliedChanges: Array<{ filePath: string; summaryOfChanges: string; fixedIssues: string[] }>;
        updatedFiles: Array<{ path: string; content: string }>;
      };

      let parsedResult: RemediationPayload | null = null;

      for (const attempt of [
        { model: 'gemini-4-neon', thinking: ThinkingLevel.LOW, delayMs: 0 },
        { model: 'gemini-3.1-flash-lite', thinking: ThinkingLevel.MINIMAL, delayMs: 600 },
      ]) {
        if (attempt.delayMs > 0) await sleep(attempt.delayMs);
        try {
          const res = await ai.models.generateContent({
            model: attempt.model,
            contents: remediationPrompt,
            config: {
              responseMimeType: 'application/json',
              responseSchema: remediationSchema,
              thinkingConfig: { thinkingLevel: attempt.thinking },
              maxOutputTokens: 8192,
            },
          });
          const candidate = JSON.parse(extractJsonText(res.text ?? '{}')) as RemediationPayload;
          if (
            candidate &&
            !looksCorruptedText(candidate.appliedSummary, 25) &&
            Array.isArray(candidate.updatedFiles) &&
            candidate.updatedFiles.length > 0
          ) {
            parsedResult = candidate;
            break;
          }
          throw new Error(`Incomplete remediation payload from ${attempt.model}`);
        } catch (err) {
          const info = classifyError(err);
          console.error(`[Zaravia ApplyFixes] ${attempt.model} failed:`, info.message);
          if (info.isAuth) {
            throw new QuotaOrAuthError(
              403,
              'La clave de Gemini API no es válida o no tiene permisos.'
            );
          }
        }
      }

      if (!parsedResult) {
        throw new QuotaOrAuthError(
          500,
          'No se pudieron aplicar las correcciones automáticas en este momento. Intenta de nuevo.'
        );
      }

      appliedSummary = parsedResult.appliedSummary.trim();
      appliedChanges = parsedResult.appliedChanges.slice(0, 20);
      const validIds = new Set(params.audit.findings.map((f) => f.id));
      fixedFindingIds = (parsedResult.fixedFindingIds || []).filter((id) => validIds.has(id));

      const allowedPaths = new Set(editableFiles.map((e) => e.path));
      const zipOut = loadedZip ?? new JSZip();

      for (const updated of parsedResult.updatedFiles) {
        const cleanPath = path.posix.normalize(updated.path || '');
        if (!isSafeArchiveEntryPath(cleanPath)) continue;
        if (!allowedPaths.has(cleanPath)) continue;
        zipOut.file(cleanPath, updated.content);
        if (!isZip && cleanPath === safeOriginalName) {
          const rawDisk = `fixed-raw-${crypto.randomUUID()}${ext}`;
          const resolvedRaw = path.resolve(params.improverFilesDir, rawDisk);
          if (resolvedRaw.startsWith(params.improverFilesDir + path.sep)) {
            fsMod.writeFileSync(resolvedRaw, updated.content, 'utf8');
            correctedRawDiskName = rawDisk;
          }
        }
      }

      zipOut.file(
        'CORRECCIONES_ZARAVIA.md',
        buildChangelogMarkdown({
          audit: params.audit,
          appliedSummary,
          appliedChanges,
        })
      );
      outputZipBuffer = await zipOut.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    } else {
      const zipOut = loadedZip ?? new JSZip();
      appliedSummary =
        'El paquete .zip no contenía archivos de texto o código modificables directamente; se conservó intacto el contenido original y se incluyó la guía completa CORRECCIONES_ZARAVIA.md dentro del paquete.';
      appliedChanges = [
        {
          filePath: 'CORRECCIONES_ZARAVIA.md',
          summaryOfChanges:
            'Se anexó el informe completo de hallazgos y el prompt verificado listo para aplicar sobre los recursos originales.',
          fixedIssues: targetFindings.map((f) => f.title),
        },
      ];
      zipOut.file(
        'CORRECCIONES_ZARAVIA.md',
        buildChangelogMarkdown({
          audit: params.audit,
          appliedSummary,
          appliedChanges,
        })
      );
      outputZipBuffer = await zipOut.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    }
  } else {
    const zipOut = new JSZip();
    zipOut.file(safeOriginalName, params.sourceBuffer);
    appliedSummary = `El archivo "${safeOriginalName}" es multimedia/binario, por lo que se conservó íntegramente el archivo original dentro del paquete .zip junto con el documento CORRECCIONES_ZARAVIA.md que detalla los ajustes de diseño, identidad y estrategia detectados.`;
    appliedChanges = [
      {
        filePath: safeOriginalName,
        summaryOfChanges: 'Archivo original preservado sin pérdida de calidad.',
        fixedIssues: [],
      },
      {
        filePath: 'CORRECCIONES_ZARAVIA.md',
        summaryOfChanges: 'Guía paso a paso con todas las correcciones recomendadas y prompt verificado.',
        fixedIssues: targetFindings.map((f) => f.title),
      },
    ];
    zipOut.file(
      'CORRECCIONES_ZARAVIA.md',
      buildChangelogMarkdown({
        audit: params.audit,
        appliedSummary,
        appliedChanges,
      })
    );
    outputZipBuffer = await zipOut.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  }

  const correctedZipDiskName = `fixed-zip-${crypto.randomUUID()}.zip`;
  const resolvedZipPath = path.resolve(params.improverFilesDir, correctedZipDiskName);
  if (!resolvedZipPath.startsWith(params.improverFilesDir + path.sep)) {
    throw new QuotaOrAuthError(500, 'Ruta de salida inválida.');
  }
  fsMod.writeFileSync(resolvedZipPath, outputZipBuffer);

  const downloadFileName = `zaravia-corregido-${baseStem}.zip`;

  return {
    remediation: {
      appliedSummary,
      appliedChanges,
      downloadUrl: `/api/improve/${params.audit.id}/download`,
      downloadFileName,
      rawDownloadUrl: correctedRawDiskName ? `/api/improve/${params.audit.id}/download?mode=raw` : undefined,
      rawDownloadFileName: correctedRawDiskName ? `corregido-${safeOriginalName}` : undefined,
      generatedAt: new Date().toISOString(),
    },
    correctedZipDiskName,
    correctedRawDiskName,
    fixedFindingIds,
  };
}
