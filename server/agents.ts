import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import crypto from 'node:crypto';
import type {
  AgeGroup,
  GroundingSource,
  IdeaPackage,
  RouletteGenerationResult,
  RouletteSlice,
  SubAgentReport,
} from '../src/types.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no está configurada en el servidor.');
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

export class QuotaOrAuthError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface ChannelSpec {
  id: string;
  channelName: string;
  focus: string;
}

const CHANNELS: ChannelSpec[] = [
  {
    id: 'agent-pop-sports',
    channelName: 'Cultura Pop + Deportes',
    focus: 'Cruces entre torneos deportivos, cine, cómics y fenómenos actuales',
  },
  {
    id: 'agent-world-fiction',
    channelName: 'Política Mundial + Ficción',
    focus: 'Dilemas internacionales, historia y mundos especulativos',
  },
  {
    id: 'agent-science-everyday',
    channelName: 'Ciencia + Objetos Cotidianos',
    focus: 'Inventos reales mezclados con objetos insólitos de la vida diaria',
  },
  {
    id: 'agent-art-music',
    channelName: 'Arte + Música + Folclore',
    focus: 'Ritmos musicales, pintura, danza y tradiciones de distintas naciones',
  },
  {
    id: 'agent-mechanics',
    channelName: 'Mecánicas Híbridas',
    focus: 'Reglas de juego, giros narrativos y restricciones creativas',
  },
];

// Zaravia graphic-novel studio palette (rich, modern, non-neon, non-vintage)
const WHEEL_PALETTE: Array<{ color: string; textColor: string }> = [
  { color: '#E84E3C', textColor: '#FFFFFF' },
  { color: '#121629', textColor: '#F6F7FB' },
  { color: '#2541B2', textColor: '#FFFFFF' },
  { color: '#E89B26', textColor: '#121629' },
  { color: '#0F8B7D', textColor: '#FFFFFF' },
  { color: '#B83B5E', textColor: '#FFFFFF' },
  { color: '#1D6FA5', textColor: '#FFFFFF' },
  { color: '#EEF1F8', textColor: '#121629' },
  { color: '#5B4B8A', textColor: '#FFFFFF' },
  { color: '#C8553D', textColor: '#FFFFFF' },
  { color: '#1B6B5A', textColor: '#FFFFFF' },
  { color: '#2B304A', textColor: '#F6F7FB' },
];

function getAudienceDirectives(ageGroup: AgeGroup, occupation: string): string {
  const safeOccupation = occupation.trim() || 'creador multidisciplinario';
  switch (ageGroup) {
    case 'child':
      return [
        'PÚBLICO OBJETIVO: Infantil / Pre-adolescente (menor de 13 años).',
        'REGLA ESTRICTA DE CONTENIDO: Contenido 100% apto para menores, imaginativo, práctico, divertido y constructivo.',
        'PROHIBIDO: Violencia explícita, abuso, trauma psicológico grave, erotismo, sexualidad o cinismo político adulto.',
        `OFICIO / PERFIL DEL USUARIO: ${safeOccupation}.`,
      ].join('\n');
    case 'teen':
      return [
        'PÚBLICO OBJETIVO: Adolescente (13 a 17 años).',
        'REGLA ESTRICTA DE CONTENIDO: Temáticas vibrantes, misterios urbanos, sátira social, dilemas éticos, ciencia ficción o deportes con profundidad artística.',
        'PROHIBIDO: Contenido sexual explícito o violencia sexual.',
        `OFICIO / PERFIL DEL USUARIO: ${safeOccupation}.`,
      ].join('\n');
    case 'senior':
      return [
        'PÚBLICO OBJETIVO: Adulto Mayor / Experto (+36 años, mayor de edad).',
        'REGLA DE CONTENIDO: Temas maduros, complejos y sin infantilización. Puede abordar geopolítica profunda de distintas naciones, dilemas históricos, psicología humana compleja, relaciones adultas o sátira política (manteniendo enfoque creativo responsable).',
        `OFICIO / PERFIL DEL USUARIO: ${safeOccupation}.`,
      ].join('\n');
    case 'adult':
    default:
      return [
        'PÚBLICO OBJETIVO: Adulto (+18 años, mayor de edad).',
        'REGLA DE CONTENIDO: Espectro creativo adulto completo: geopolítica compleja, trauma psicológico en ficción/arte, conflictos sociales agudos, relaciones humanas/sexuales adultas tratadas desde el arte o la narrativa y sátira incisiva.',
        `OFICIO / PERFIL DEL USUARIO: ${safeOccupation}.`,
      ].join('\n');
  }
}

interface GeneratedSeed {
  channelName: string;
  shortLabel: string;
  conceptName: string;
  situation: string;
  fourElements: string[];
  mechanic: string;
  relatedThemes: string[];
}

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

export async function generateMultiAgentRoulette(
  ageGroup: AgeGroup,
  occupation: string
): Promise<RouletteGenerationResult> {
  const ai = getAiClient();
  const startedAt = Date.now();
  const entropy = crypto.randomBytes(6).toString('hex');
  const audienceRules = getAudienceDirectives(ageGroup, occupation);

  const prompt = [
    'Eres el motor creativo de ZARAVIA (por Grillo Studios × Clarity Studios).',
    `Semilla aleatoria de sesión: ${entropy}-${Date.now()}.`,
    audienceRules,
    'REGLA FUNDAMENTAL DE MEZCLA TOTAL (OBLIGATORIA):',
    'Cada una de las 12 propuestas DEBE mezclar temas COMPLETAMENTE DISTINTOS entre sí dentro del mismo paquete (por ejemplo: Deportes + Ficción + Política Internacional + Música/Objetos cotidianos).',
    'NUNCA entregues 4 elementos del mismo género o categoría. Si el gajo toca deportes, mézclalo a la fuerza con ciencia ficción, gastronomía, leyes antiguas o música urbana.',
    '',
    'REGLA DE NOMBRES ORIGINALES (ESTILO ZARAVIA):',
    'El campo "conceptName" debe ser un nombre inventado, sonoro, vibrante, corto y memorable del mismo estilo que "Zaravia" (ejemplos de vibra: Solvanya, Kirella, Vaelor, Nimbora, Orendel, Talisor, Lumendel, Brisalia, Maravel, Zafirel — NO copies los ejemplos, inventa 12 nombres nuevos únicos). Prohibido usar nombres genéricos como "Proyecto X", "Crónicas de..." o "El misterio de...".',
    '',
    'Genera exactamente 12 propuestas distribuidas entre estos 5 canales híbridos: Cultura Pop + Deportes, Política Mundial + Ficción, Ciencia + Objetos Cotidianos, Arte + Música + Folclore, Mecánicas Híbridas.',
    'Cada propuesta debe incluir:',
    '- channelName: uno de los 5 canales listados.',
    '- shortLabel: 2 palabras vibrantes para el gajo de la ruleta.',
    '- conceptName: nombre único e inventado estilo "Zaravia" (1 o 2 palabras).',
    '- situation: situación o conflicto sorprendente donde chocan al menos 2 mundos distintos (actual o histórico).',
    '- fourElements: exactamente 4 elementos DISPARES entre sí (1 de deporte/competencia, 1 de ficción/ciencia/mito, 1 de política/historia/sociedad, 1 de música/arte/objeto cotidiano). Indica entre paréntesis su categoría si ayuda a notar el contraste.',
    '- mechanic: una mecánica concreta y accionable para aplicar en un juego, dibujo, historieta o historia.',
    '- relatedThemes: array de 3 temas de esta lista exacta: ["Deportes", "Ficción", "Política", "Cultura", "Música", "Ciencia", "Objetos", "Videojuegos"].',
    '',
    'Responde exclusivamente con un objeto JSON válido con la forma { "slices": [ ... ] }.',
  ].join('\n');

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      slices: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            channelName: { type: Type.STRING },
            shortLabel: { type: Type.STRING },
            conceptName: { type: Type.STRING },
            situation: { type: Type.STRING },
            fourElements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            mechanic: { type: Type.STRING },
            relatedThemes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['channelName', 'shortLabel', 'conceptName', 'situation', 'fourElements', 'mechanic', 'relatedThemes'],
        },
      },
    },
    required: ['slices'],
  };

  const attempts: Array<{ model: string; useSearch: boolean; thinking: ThinkingLevel; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', useSearch: true, thinking: ThinkingLevel.LOW, delayMs: 0 },
    { model: 'gemini-3.1-flash-lite', useSearch: false, thinking: ThinkingLevel.MINIMAL, delayMs: 800 },
    { model: 'gemini-4-hydrogen', useSearch: false, thinking: ThinkingLevel.LOW, delayMs: 1400 },
  ];

  let rawText = '';
  let sources: GroundingSource[] = [];
  let usedFallbackMode = false;
  let lastError: unknown = null;

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }

    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: prompt,
        config: attempt.useSearch
          ? {
              tools: [{ googleSearch: {} }],
              thinkingConfig: { thinkingLevel: attempt.thinking },
            }
          : {
              responseMimeType: 'application/json',
              responseSchema,
              thinkingConfig: { thinkingLevel: attempt.thinking },
            },
      });

      rawText = extractJsonText(response.text ?? '{}');
      const testParse = JSON.parse(rawText) as { slices?: GeneratedSeed[] };
      if (!Array.isArray(testParse.slices) || testParse.slices.length === 0) {
        throw new Error('Empty slices in Gemini response');
      }

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (Array.isArray(chunks)) {
        sources = chunks
          .map((c) => c.web)
          .filter((w): w is { uri: string; title: string } => Boolean(w?.uri && w?.title))
          .slice(0, 4)
          .map((w) => ({ title: w.title, uri: w.uri }));
      }
      usedFallbackMode = !attempt.useSearch;
      lastError = null;
      break;
    } catch (err) {
      lastError = err;
      const info = classifyError(err);
      console.error(`[Zaravia Gemini] Attempt ${i + 1} (${attempt.model}, search=${attempt.useSearch}) failed:`, info.message);
      if (info.isAuth) {
        throw new QuotaOrAuthError(
          403,
          'La clave de Gemini API no es válida o no tiene permisos. Verifica GEMINI_API_KEY en Settings > Secrets.'
        );
      }
    }
  }

  if (lastError) {
    const info = classifyError(lastError);
    if (info.isRateLimit) {
      throw new QuotaOrAuthError(
        429,
        'Se alcanzó temporalmente el límite de solicitudes o cuota de la API de Gemini. Espera unos segundos e inténtalo de nuevo, o revisa tu plan y clave en Settings > Secrets.'
      );
    }
    throw new QuotaOrAuthError(
      500,
      `No se pudo completar la consulta de subagentes (${info.message.slice(0, 180)}).`
    );
  }

  let parsed: { slices?: GeneratedSeed[] } = {};
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = { slices: [] };
  }

  const rawSeeds = Array.isArray(parsed.slices) ? parsed.slices : [];
  if (rawSeeds.length === 0) {
    throw new QuotaOrAuthError(500, 'La respuesta de los canales llegó vacía. Intenta generar otra ruleta.');
  }

  const shuffledSeeds = [...rawSeeds].sort(() => Math.random() - 0.5).slice(0, 12);

  const slices: RouletteSlice[] = shuffledSeeds.map((seed, idx) => {
    const elements = (seed.fourElements ?? []).filter(Boolean).slice(0, 4);
    while (elements.length < 4) {
      elements.push(`Elemento sorpresa #${elements.length + 1}`);
    }

    const matchedChannel =
      CHANNELS.find((c) => c.channelName.toLowerCase() === (seed.channelName || '').toLowerCase())?.channelName ??
      CHANNELS[idx % CHANNELS.length].channelName;

    const palette = WHEEL_PALETTE[idx % WHEEL_PALETTE.length];
    const pkg: IdeaPackage = {
      id: `idea-${Date.now()}-${idx}-${crypto.randomBytes(2).toString('hex')}`,
      randomName: seed.conceptName || 'Zafirel',
      situation: seed.situation || 'Conflicto inesperado donde chocan deporte, ficción y política.',
      elements: [elements[0], elements[1], elements[2], elements[3]],
      mechanic: seed.mechanic || 'Alternar reglas de dos mundos opuestos cada tres turnos.',
      channel: matchedChannel,
      relatedThemes:
        Array.isArray(seed.relatedThemes) && seed.relatedThemes.length > 0
          ? seed.relatedThemes.slice(0, 4)
          : ['Deportes', 'Ficción', 'Cultura'],
      toneSummary:
        ageGroup === 'child'
          ? 'Apto para menores: mezcla curiosa y segura.'
          : ageGroup === 'teen'
            ? 'Enfoque juvenil: mezcla ágil y contrastada.'
            : `Enfoque adulto calibrado (${occupation || 'Creador'}).`,
      sources,
    };

    return {
      id: `slice-${idx + 1}-${crypto.randomBytes(3).toString('hex')}`,
      label: (seed.shortLabel || seed.conceptName || matchedChannel).slice(0, 24),
      channel: matchedChannel,
      color: palette.color,
      textColor: palette.textColor,
      ideaPackage: pkg,
    };
  });

  const totalDuration = Date.now() - startedAt;
  const agentReports: SubAgentReport[] = CHANNELS.map((ch) => {
    const count = slices.filter((s) => s.channel === ch.channelName).length;
    return {
      id: ch.id,
      channelName: ch.channelName,
      focus: ch.focus,
      status: usedFallbackMode ? 'fallback' : 'completed',
      itemsFound: count,
      sourcesCount: sources.length,
      durationMs: Math.max(120, Math.round(totalDuration / CHANNELS.length)),
    };
  });

  return {
    slices,
    agentReports,
    adaptedFor: {
      ageGroup,
      occupation: occupation || 'Creador general',
    },
    generatedAt: new Date().toISOString(),
  };
}
