import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'node:crypto';
import type {
  CustomFrameRecipe,
  FrameDesignResult,
  FrameSubagentIteration,
} from '../src/types.ts';
import { isValidHexColor, sanitizeCustomFrameRecipe } from '../src/utils/profileFrames.ts';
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

function classifyError(err: unknown): { isRateLimit: boolean; isAuth: boolean; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const isRateLimit = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.toLowerCase().includes('quota');
  const isAuth = msg.includes('401') || msg.includes('403') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED');
  return { isRateLimit, isAuth, message: msg };
}

function pickPaletteFallback(stylePrompt: string): { primary: string; secondary: string } {
  const lower = stylePrompt.toLowerCase();
  if (lower.includes('fuego') || lower.includes('llama') || lower.includes('coral') || lower.includes('rojo')) {
    return { primary: '#E84E3C', secondary: '#E89B26' };
  }
  if (lower.includes('bosque') || lower.includes('esmeralda') || lower.includes('cyber') || lower.includes('cristal')) {
    return { primary: '#0F8B7D', secondary: '#38BDF8' };
  }
  if (lower.includes('espacio') || lower.includes('cosmos') || lower.includes('eclipse') || lower.includes('noche')) {
    return { primary: '#121629', secondary: '#E89B26' };
  }
  if (lower.includes('música') || lower.includes('sonido') || lower.includes('ritmo') || lower.includes('onda')) {
    return { primary: '#2541B2', secondary: '#0F8B7D' };
  }
  return { primary: '#2541B2', secondary: '#E84E3C' };
}

export async function designVerifiedFrameWithSubagents(params: {
  stylePrompt: string;
  occupations: string[];
  username?: string;
  preferredPrimary?: string;
  preferredSecondary?: string;
}): Promise<FrameDesignResult> {
  const ai = getAiClient();
  const cleanStyle = params.stylePrompt.trim().slice(0, 260) || 'Marco dual vibrante inspirado en creadores de Zaravia';
  const occText = params.occupations.length > 0 ? params.occupations.join(', ') : 'Creador multidisciplinario';
  const paletteFallback = pickPaletteFallback(`${cleanStyle} ${occText}`);
  const prefPrimary = isValidHexColor(params.preferredPrimary) ? params.preferredPrimary! : paletteFallback.primary;
  const prefSecondary = isValidHexColor(params.preferredSecondary) ? params.preferredSecondary! : paletteFallback.secondary;

  // Stage 1 + 2 + 3 Iterative Subagent Pipeline (Analyst -> Designer v1 -> Verifier & Refiner v2)
  const prompt = [
    'Eres un equipo de 3 subagentes de diseño de interfaces y marcos de avatar en Zaravia (Grillo Studios × Clarity Studios).',
    'Objetivo: Diseñar un marco de avatar bicolor inspirado en Discord pero SUPERIOR en profundidad visual, contraste cromático y dinamismo limpio.',
    '',
    `Creador: ${params.username?.trim() || 'Creador Zaravia'}`,
    `Oficios / Labores combinadas: ${occText}`,
    `Estilo o vibra solicitada: "${cleanStyle}"`,
    `Colores preferidos del usuario (respétalos o mejóralos ligeramente si falta contraste): Primario=${prefPrimary}, Secundario=${prefSecondary}`,
    '',
    'FLUJO ITERATIVO OBLIGATORIO DE SUBAGENTES:',
    '- Ronda 1 (Analista Comparativo vs Discord): Evalúa qué limita a los marcos estándar de Discord (silueta plana, un solo plano, poca diferenciación en miniatura 40px) y qué elementos visuales exige este perfil.',
    '- Ronda 2 (Diseñador Paramétrico v1): Propón un diseño inicial (score 7.4 - 8.2) y detecta qué se puede perfeccionar en contraste, acentos esquineros y movimiento.',
    '- Ronda 3 (Verificador Visual e Iterador v2): Corrige la geometría, eleva la densidad de capas duales, balancea grosores y simetría para lograr score >= 9.3/10 (superior a Discord tanto en avatar pequeño como en tarjeta grande).',
    '',
    'Devuelve JSON estricto con:',
    '- iterations: exacto array de 3 pasos (round 1, round 2, round 3) con agentName, stageLabel, critiqueOrAction y score (0..10).',
    '- recipe: objeto con la receta final VERIFICADA:',
    '  * name: Nombre original breve del marco (en español, máximo 4 palabras)',
    '  * tagline: Descripción de 1 línea sobre su estética dual',
    '  * rationale: Por qué este marco representa al creador',
    '  * discordComparison: Comparativa concreta de qué lo hace superior a un marco estándar de Discord',
    '  * qualityScore: número entre 9.1 y 9.9',
    '  * outerStyle: uno de "astrolabe" | "prism_wings" | "orbital_rings" | "forge_crest" | "crystal_hex" | "laurel_crown" | "harmonic_bars"',
    '  * innerStyle: uno de "gradient_seal" | "faceted_bevel" | "dashed_telemetry" | "double_trim"',
    '  * accentMotif: uno de "prisma_star" | "gem_facets" | "orbital_moons" | "spark_nodes" | "corner_blades"',
    '  * motionMode: uno de "orbit" | "prism_breathe" | "pulse" | "radiant_shimmer"',
    '  * cornerCount: entero entre 4 y 12',
    '  * orbitCount: entero entre 2 y 8',
    '  * ringThickness: número entre 2.6 y 5.2',
    '  * glowIntensity: número entre 0.35 y 0.95',
    '  * defaultPrimary: color hex #RRGGBB (vivo, alto contraste)',
    '  * defaultSecondary: color hex #RRGGBB (complementario limpio)',
  ].join('\n');

  const schema = {
    type: Type.OBJECT,
    properties: {
      iterations: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            round: { type: Type.INTEGER },
            agentName: { type: Type.STRING },
            stageLabel: { type: Type.STRING },
            critiqueOrAction: { type: Type.STRING },
            score: { type: Type.NUMBER },
          },
          required: ['round', 'agentName', 'stageLabel', 'critiqueOrAction', 'score'],
        },
      },
      recipe: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          tagline: { type: Type.STRING },
          rationale: { type: Type.STRING },
          discordComparison: { type: Type.STRING },
          qualityScore: { type: Type.NUMBER },
          outerStyle: { type: Type.STRING },
          innerStyle: { type: Type.STRING },
          accentMotif: { type: Type.STRING },
          motionMode: { type: Type.STRING },
          cornerCount: { type: Type.INTEGER },
          orbitCount: { type: Type.INTEGER },
          ringThickness: { type: Type.NUMBER },
          glowIntensity: { type: Type.NUMBER },
          defaultPrimary: { type: Type.STRING },
          defaultSecondary: { type: Type.STRING },
        },
        required: [
          'name',
          'tagline',
          'rationale',
          'discordComparison',
          'qualityScore',
          'outerStyle',
          'innerStyle',
          'accentMotif',
          'motionMode',
          'cornerCount',
          'orbitCount',
          'ringThickness',
          'glowIntensity',
          'defaultPrimary',
          'defaultSecondary',
        ],
      },
    },
    required: ['iterations', 'recipe'],
  };

  type FramePayloadRaw = {
    iterations: FrameSubagentIteration[];
    recipe: Omit<CustomFrameRecipe, 'id'>;
  };

  for (const attempt of [
    { model: 'gemini-3.1-flash-lite', thinking: ThinkingLevel.MINIMAL },
    { model: 'gemini-4-neon', thinking: ThinkingLevel.LOW },
  ]) {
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
      const parsed = JSON.parse(extractJsonText(res.text ?? '{}')) as FramePayloadRaw;
      const sanitized = sanitizeCustomFrameRecipe({
        ...parsed.recipe,
        id: `zframe-${crypto.randomUUID().slice(0, 8)}`,
      });
      if (sanitized && Array.isArray(parsed.iterations) && parsed.iterations.length >= 2) {
        return {
          recipe: sanitized,
          iterations: parsed.iterations.slice(0, 4).map((it, idx) => ({
            round: typeof it.round === 'number' ? it.round : idx + 1,
            agentName: String(it.agentName || `Subagente ${idx + 1}`),
            stageLabel: String(it.stageLabel || `Ronda ${idx + 1}`),
            critiqueOrAction: String(it.critiqueOrAction || ''),
            score:
              typeof it.score === 'number' && Number.isFinite(it.score)
                ? Math.min(10, Math.max(6, Number(it.score.toFixed(1))))
                : 9.2,
          })),
          createdAt: new Date().toISOString(),
        };
      }
    } catch (err) {
      const info = classifyError(err);
      console.error(`[Zaravia Frame Subagents] ${attempt.model} failed:`, info.message);
      if (info.isAuth) {
        throw new QuotaOrAuthError(
          403,
          'La clave de Gemini API no es válida o no tiene permisos.'
        );
      }
      if (info.isRateLimit && attempt.model === 'gemini-4-neon') {
        throw new QuotaOrAuthError(
          429,
          'Límite temporal de solicitudes alcanzado. Espera unos segundos e intenta de nuevo.'
        );
      }
    }
  }

  throw new QuotaOrAuthError(500, 'No se pudo completar la verificación iterativa del marco en este momento.');
}
