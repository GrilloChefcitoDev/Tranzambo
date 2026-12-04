import type { AgeGroup, RatedIdeaRecord, RouletteGenerationResult, RouletteSlice } from '../types';

export function isStaticPagesHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host.endsWith('github.io') || host.endsWith('vercel.app');
}

const STATIC_SEEDS: Array<{
  label: string;
  channel: string;
  color: string;
  textColor: string;
  randomName: string;
  situation: string;
  elements: [string, string, string, string];
  mechanic: string;
  relatedThemes: string[];
}> = [
  {
    label: 'Esgrima Orbital',
    channel: 'Cultura Pop + Deportes',
    color: '#E84E3C',
    textColor: '#FFFFFF',
    randomName: 'Solvanya',
    situation: 'Una final olímpica de esgrima se disputa dentro de una estación espacial mientras dos países negocian un tratado de agua.',
    elements: [
      'Florete eléctrico (Deportes)',
      'Satélite de cristal (Ficción)',
      'Boleta electoral (Política)',
      'Acordeón de viaje (Música)',
    ],
    mechanic: 'Cada punto anotado cambia la gravedad del escenario para ambos rivales.',
    relatedThemes: ['Deportes', 'Ficción', 'Política'],
  },
  {
    label: 'Ciclismo y Mito',
    channel: 'Política Mundial + Ficción',
    color: '#121629',
    textColor: '#F6F7FB',
    randomName: 'Vaelor',
    situation: 'Una vuelta ciclista internacional atraviesa un archipiélago imaginario donde pedalear alimenta los micrófonos de la asamblea.',
    elements: [
      'Maillot amarillo (Deportes)',
      'Dragón mecánico (Ficción)',
      'Arancel portuario (Política)',
      'Vinilo de salsa brava (Música)',
    ],
    mechanic: 'Si el ritmo cardíaco baja demasiado, los diálogos enemigos se vuelven indescifrables.',
    relatedThemes: ['Deportes', 'Ficción', 'Música'],
  },
  {
    label: 'Ajedrez Botánico',
    channel: 'Ciencia + Objetos Cotidianos',
    color: '#2541B2',
    textColor: '#FFFFFF',
    randomName: 'Nimbora',
    situation: 'Una liga clandestina de ajedrez rápido ocurre en un jardín genético que reacciona al precio del pan en la ciudad.',
    elements: [
      'Reloj de torneo (Deportes)',
      'Orquídea telepática (Ficción)',
      'Decreto municipal (Sociedad)',
      'Cafetera italiana (Objetos)',
    ],
    mechanic: 'Cada captura hace crecer obstáculos vivos que bloquean casillas al turno siguiente.',
    relatedThemes: ['Deportes', 'Ciencia', 'Sociedad'],
  },
  {
    label: 'Balón y Ópera',
    channel: 'Arte + Música + Folclore',
    color: '#E89B26',
    textColor: '#121629',
    randomName: 'Kirella',
    situation: 'Un partido de fútbol de barrio decide qué teatro histórico se salva de la demolición durante un festival de ópera.',
    elements: [
      'Balón cosido a mano (Deportes)',
      'Fantasma del foso (Ficción)',
      'Huelga vecinal (Política)',
      'Partitura de soprano (Música)',
    ],
    mechanic: 'Los pases precisos desbloquean compases que aceleran o detienen el reloj.',
    relatedThemes: ['Deportes', 'Música', 'Cultura'],
  },
  {
    label: 'Remo y Nave',
    channel: 'Mecánicas Híbridas',
    color: '#0F8B7D',
    textColor: '#FFFFFF',
    randomName: 'Orendel',
    situation: 'Una regata universitaria termina transportada a un mar subterráneo donde comercian con recuerdos escritos.',
    elements: [
      'Remo de carbono (Deportes)',
      'Brújula de hueso (Ficción)',
      'Constitución doblada (Política)',
      'Tostadora retro (Objetos)',
    ],
    mechanic: 'Empiezas la obra desde el final y debes pagar recursos reales para retroceder escenas.',
    relatedThemes: ['Deportes', 'Ficción', 'Objetos'],
  },
  {
    label: 'Salto Astral',
    channel: 'Cultura Pop + Deportes',
    color: '#B83B5E',
    textColor: '#FFFFFF',
    randomName: 'Talisor',
    situation: 'Atletas de salto con pértiga entrenan sobre rascacielos durante un apagón global provocado por una radio pirata.',
    elements: [
      'Pértiga flexible (Deportes)',
      'Señal alienígena (Ficción)',
      'Censura radial (Política)',
      'Casete de rock indie (Música)',
    ],
    mechanic: 'Solo puedes comunicarte durante los 4 segundos que dura cada salto en el aire.',
    relatedThemes: ['Deportes', 'Ficción', 'Música'],
  },
  {
    label: 'Boxeo y Archivo',
    channel: 'Política Mundial + Ficción',
    color: '#1D6FA5',
    textColor: '#FFFFFF',
    randomName: 'Lumendel',
    situation: 'Un ring ambulante viaja en tren entre fronteras resolviendo disputas diplomáticas sin armas mediante asaltos cronometrados.',
    elements: [
      'Guantes vendados (Deportes)',
      'Pasaporte infinito (Ficción)',
      'Embajada nocturna (Política)',
      'Lámpara de escritorio (Objetos)',
    ],
    mechanic: 'Cada golpe esquivado te permite reescribir una cláusula del conflicto.',
    relatedThemes: ['Deportes', 'Política', 'Ficción'],
  },
  {
    label: 'Natación Sonora',
    channel: 'Arte + Música + Folclore',
    color: '#EEF1F8',
    textColor: '#121629',
    randomName: 'Brisalia',
    situation: 'Un equipo de natación artística descubre que sus coreografías despiertan corrientes musicales bajo un museo inundado.',
    elements: [
      'Gafas de piscina (Deportes)',
      'Sirena mecánica (Ficción)',
      'Presupuesto cultural (Sociedad)',
      'Sintetizador portátil (Música)',
    ],
    mechanic: 'Sincronizar movimientos en espejo duplica el alcance visual y sonoro.',
    relatedThemes: ['Deportes', 'Música', 'Cultura'],
  },
  {
    label: 'Tenis de Niebla',
    channel: 'Ciencia + Objetos Cotidianos',
    color: '#5B4B8A',
    textColor: '#FFFFFF',
    randomName: 'Maravel',
    situation: 'Un torneo de tenis sobre tejados coincide con una lluvia magnética que borra las leyes escritas en papel.',
    elements: [
      'Raqueta clásica (Deportes)',
      'Nube magnética (Ciencia)',
      'Código civil (Política)',
      'Paraguas amarillo (Objetos)',
    ],
    mechanic: 'La pelota rebota cambiando la perspectiva de cámara o narrador en cada punto.',
    relatedThemes: ['Deportes', 'Ciencia', 'Objetos'],
  },
  {
    label: 'Béisbol Arcano',
    channel: 'Cultura Pop + Deportes',
    color: '#C8553D',
    textColor: '#FFFFFF',
    randomName: 'Zafirel',
    situation: 'Un estadio abandonado cobra vida cada noche de elecciones para jugar una entrada decisiva entre personajes olvidados.',
    elements: [
      'Bate de fresno (Deportes)',
      'Espectro amable (Ficción)',
      'Urna transparente (Política)',
      'Trompeta de jazz (Música)',
    ],
    mechanic: 'Tienes únicamente 3 lanzamientos para unir todas las subtramas.',
    relatedThemes: ['Deportes', 'Ficción', 'Política'],
  },
  {
    label: 'Escalada Cívica',
    channel: 'Mecánicas Híbridas',
    color: '#1B6B5A',
    textColor: '#FFFFFF',
    randomName: 'Corvanya',
    situation: 'Escaladores urbanos suben una torre de archivo viviente para rescatar un tratado musical perdido hace un siglo.',
    elements: [
      'Mosquetón de titanio (Deportes)',
      'Torre que respira (Ficción)',
      'Firma diplomática (Política)',
      'Llave de buhardilla (Objetos)',
    ],
    mechanic: 'Cada agarre que sueltas borra un elemento del inventario permanente.',
    relatedThemes: ['Deportes', 'Ficción', 'Objetos'],
  },
  {
    label: 'Patinaje Solar',
    channel: 'Arte + Música + Folclore',
    color: '#2B304A',
    textColor: '#F6F7FB',
    randomName: 'Valerion',
    situation: 'Patinadores de velocidad recorren un desierto de espejos solares transmitiendo conciertos clandestinos a pueblos vecinos.',
    elements: [
      'Patines en línea (Deportes)',
      'Espejo estelar (Ficción)',
      'Cooperativa energética (Sociedad)',
      'Batería electrónica (Música)',
    ],
    mechanic: 'Mantener la velocidad alta mantiene iluminada la historia; frenar la apaga.',
    relatedThemes: ['Deportes', 'Música', 'Ciencia'],
  },
];

export function buildStaticPagesRoulette(ageGroup: AgeGroup, occupation: string): RouletteGenerationResult {
  const shuffled = [...STATIC_SEEDS].sort(() => Math.random() - 0.5);
  const slices: RouletteSlice[] = shuffled.map((item, idx) => ({
    id: `static-slice-${idx}-${Date.now()}`,
    label: item.label,
    channel: item.channel,
    color: item.color,
    textColor: item.textColor,
    ideaPackage: {
      id: `static-idea-${idx}-${Date.now()}`,
      randomName: item.randomName,
      situation: item.situation,
      elements: item.elements,
      mechanic: item.mechanic,
      channel: item.channel,
      relatedThemes: item.relatedThemes,
      toneSummary: `Modo estático (${ageGroup} · ${occupation || 'Creador'}).`,
      sources: [],
    },
  }));

  return {
    slices,
    agentReports: [
      {
        id: 'static-1',
        channelName: 'Mezcla Multi-Tema (Estático)',
        focus: 'Cultura, Deportes, Ficción y Política combinados',
        status: 'completed',
        itemsFound: 12,
        sourcesCount: 0,
        durationMs: 45,
      },
    ],
    adaptedFor: { ageGroup, occupation: occupation || 'Creador' },
    generatedAt: new Date().toISOString(),
  };
}

export const STATIC_SEED_IDEAS: RatedIdeaRecord[] = [
  {
    id: 'idea-seed-1',
    ideaName: 'Vaelor',
    situation:
      'Un campeonato mundial de ciclismo atraviesa un archipiélago ficticio durante una cumbre diplomática donde las bicicletas generan la energía de los micrófonos.',
    elements: [
      'Maillot amarillo (Deportes)',
      'Dragón mecánico dormido (Ficción)',
      'Tratado de fronteras (Política)',
      'Vinilo de salsa brava (Música)',
    ],
    mechanic: 'Pedalear en sincronía mantiene encendida la traducción simultánea de la historia.',
    themes: ['Deportes', 'Ficción', 'Política', 'Música'],
    ratings: { 'seed-1': 9, 'seed-2': 10 },
    createdAt: '2026-12-01T12:00:00.000Z',
  },
  {
    id: 'idea-seed-2',
    ideaName: 'Nimbora',
    situation:
      'Una liga secreta de ajedrez rápido compite dentro de un invernadero orbital mientras negocian el precio del agua en una ciudad costera.',
    elements: [
      'Reloj de torneo (Deportes)',
      'Nave de carga oxidada (Ficción)',
      'Impuesto municipal (Sociedad)',
      'Café espresso doble (Cotidiano)',
    ],
    mechanic: 'Cada pieza capturada elimina un recurso real del presupuesto del jugador.',
    themes: ['Deportes', 'Ficción', 'Sociedad', 'Objetos'],
    ratings: { 'seed-1': 8 },
    createdAt: '2026-12-01T15:30:00.000Z',
  },
];

export function buildStaticImprovementAudit(params: {
  projectTitle: string;
  ideaText: string;
  fileName?: string;
}): import('../types').ImprovementAudit {
  const title =
    params.projectTitle.trim() ||
    (params.fileName ? `Auditoría de ${params.fileName}` : 'Auditoría de idea creativa');
  const preview = (params.ideaText || params.fileName || 'Proyecto creativo en evolución').slice(0, 260);
  const hasCode = Boolean(
    params.fileName &&
      /\.(ts|tsx|js|jsx|py|cs|gd|lua|html|css|json|zip)$/i.test(params.fileName)
  );
  const contentType = hasCode ? 'Código fuente / Prototipo técnico' : 'Idea o concepto de proyecto';
  const languageOrMedium = hasCode
    ? params.fileName?.split('.').pop()?.toUpperCase() || 'Código'
    : 'Documento conceptual en español';

  return {
    id: `audit-static-${Date.now()}`,
    title,
    inputPreview: preview,
    fileName: params.fileName,
    detectedContentType: contentType,
    detectedLanguageOrMedium: languageOrMedium,
    maturityStage: hasCode ? 'Prototipo en mantenimiento' : 'Idea inicial por reforzar',
    overallFeedback:
      'Los subagentes detectaron una base con potencial real, pero faltan reglas explícitas de identidad visual, manejo de estados límite y un bucle central medible. En lugar de reconstruir todo desde cero, conviene atacar primero los 3 frentes priorizados abajo para darle cohesión y mantenibilidad.',
    strengths: [
      'Tiene un gancho temático reconocible que puede diferenciarse rápido.',
      'Es fácil iterar por módulos sin rehacer toda la arquitectura.',
    ],
    verifiedMasterPrompt: [
      `Contexto: Estás asistiendo en el mantenimiento y mejora incremental de "${title}" (${contentType}).`,
      `Objetivo: NO rehagas el proyecto desde cero. Aplica mejoras puntuales que refuercen su identidad propia, corrijan fricciones técnicas y consoliden su mecánica principal.`,
      `Frentes prioritarios:`,
      `1. Definir una regla de fallo/recompensa clara y estados límite seguros.`,
      `2. Elevar la jerarquía visual, paleta propia y retroalimentación inmediata al usuario.`,
      `3. Documentar módulos clave y separar datos de presentación para facilitar el mantenimiento.`,
      `Entrega cambios concretos, explica el porqué de cada ajuste y conserva la esencia original del autor.`,
    ].join('\n'),
    promptVerificationNotes:
      'Verificado: especifica alcance incremental, evita reescritura total, preserva identidad y exige criterios concretos de mantenimiento.',
    findings: [
      {
        id: `fnd-err-${Date.now()}`,
        agentName: 'Inspector de Errores y Mantenimiento',
        category: 'maintenance',
        severity: 'alta',
        title: 'Separar configuración, estado persistente y casos límite vacíos',
        summary:
          'Cuando el proyecto crece sin validar entradas vacías o fallos de carga, aparecen bloqueos silenciosos difíciles de depurar.',
        recommendation:
          'Centraliza validaciones iniciales, agrega mensajes de error accionables y guarda el progreso en una estructura tipada.',
        status: 'pendiente',
      },
      {
        id: `fnd-id-${Date.now() + 1}`,
        agentName: 'Director de Diseño e Identidad',
        category: 'identity',
        severity: 'alta',
        title: 'Consolidar firma visual y voz propia frente a plantillas genéricas',
        summary:
          'La propuesta necesita un contraste cromático definido, tipografía con carácter y micro-detalles coherentes con su universo.',
        recommendation:
          'Define máximo 3 tonos dominantes, un motivo gráfico recurrente y textos de interfaz con personalidad consistente.',
        status: 'pendiente',
      },
      {
        id: `fnd-str-${Date.now() + 2}`,
        agentName: 'Estratega de Mecánica y Producto',
        category: 'strategy',
        severity: 'media',
        title: 'Aterrizar el bucle central en una acción comprobable de 30 segundos',
        summary:
          'Una idea ambiciosa pierde fuerza si el usuario o jugador no entiende qué decisión toma primero y qué consecuencia recibe.',
        recommendation:
          'Redacta una regla núcleo de entrada -> fricción -> recompensa antes de añadir sistemas secundarios.',
        status: 'pendiente',
      },
    ],
    subAgents: [
      {
        id: 'detector',
        agentName: 'Detector de Contenido',
        role: 'Clasificación de formato, lenguaje y madurez',
        status: 'completed',
        findingsCount: 0,
        durationMs: 42,
      },
      {
        id: 'inspector',
        agentName: 'Inspector de Errores y Mantenimiento',
        role: 'Fallas técnicas, deuda de código y casos límite',
        status: 'completed',
        findingsCount: 1,
        durationMs: 65,
      },
      {
        id: 'director',
        agentName: 'Director de Diseño e Identidad',
        role: 'Estética, ritmo visual, UX y firma autoral',
        status: 'completed',
        findingsCount: 1,
        durationMs: 58,
      },
      {
        id: 'estratega',
        agentName: 'Estratega de Mecánica y Producto',
        role: 'Solidez conceptual, alcance y retención',
        status: 'completed',
        findingsCount: 1,
        durationMs: 61,
      },
      {
        id: 'verificador',
        agentName: 'Verificador de Prompt Especializado',
        role: 'Auditoría de calidad del prompt maestro',
        status: 'completed',
        findingsCount: 0,
        durationMs: 49,
      },
    ],
    createdAt: new Date().toISOString(),
  };
}

export function buildStaticFindingDeepDive(
  audit: import('../types').ImprovementAudit,
  finding: import('../types').ImprovementFinding
): import('../types').FindingDeepDive {
  return {
    detailedExplanation: `${finding.summary} En el contexto de "${audit.title}" (${audit.detectedContentType}), resolver este punto evita retrabajo más adelante y refuerza directamente la calidad percibida sin alterar lo que ya funciona.`,
    implementationSteps: [
      'Delimita el módulo o apartado exacto donde ocurre este hallazgo antes de editar otros archivos.',
      finding.recommendation,
      'Verifica el resultado probando un caso normal, un caso vacío y la experiencia en pantalla móvil.',
    ],
    implementationPrompt: [
      `Actúa como ingeniero y director creativo senior trabajando sobre "${audit.title}" (${audit.detectedLanguageOrMedium}).`,
      `Mejora específica a resolver (${finding.category} · prioridad ${finding.severity}): ${finding.title}.`,
      `Diagnóstico: ${finding.summary}`,
      `Directriz: ${finding.recommendation}`,
      `Restricción clave: No reescribas el proyecto completo; aplica únicamente esta mejora conservando la identidad actual y explica qué archivos o secciones ajustaste.`,
    ].join('\n'),
    generatedAt: new Date().toISOString(),
  };
}

export async function buildStaticRemediationZip(
  audit: import('../types').ImprovementAudit,
  uploadedFile?: File
): Promise<import('../types').RemediationResult> {
  const { default: JSZip } = await import('jszip');
  const safeName = uploadedFile?.name || audit.fileName || 'proyecto';
  const extMatch = safeName.match(/\.([^.]+)$/);
  const ext = extMatch ? `.${extMatch[1].toLowerCase()}` : '';
  const stem = safeName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '_') || 'proyecto';

  const zip = uploadedFile && ext === '.zip'
    ? await JSZip.loadAsync(await uploadedFile.arrayBuffer())
    : new JSZip();

  if (uploadedFile && ext !== '.zip') {
    const content = await uploadedFile.arrayBuffer();
    zip.file(safeName, content);
  }

  const fixedIssues = audit.findings.map((f) => f.title);
  const appliedSummary = `Se procesó "${safeName}" y se empaquetó junto con el informe técnico CORRECCIONES_ZARAVIA.md aplicando la guía de mantenimiento, diseño e identidad para sus ${audit.findings.length} hallazgos.`;
  const changelog = [
    `# Correcciones aplicadas por Zaravia — ${audit.title}`,
    '',
    appliedSummary,
    '',
    '## Hallazgos incluidos',
    ...audit.findings.map((f, i) => `${i + 1}. [${f.severity}] ${f.title}: ${f.recommendation}`),
    '',
    '## Prompt maestro verificado',
    audit.verifiedMasterPrompt,
  ].join('\n');

  zip.file('CORRECCIONES_ZARAVIA.md', changelog);
  const blob = await zip.generateAsync({ type: 'blob' });
  const downloadUrl = URL.createObjectURL(blob);

  return {
    appliedSummary,
    appliedChanges: [
      {
        filePath: safeName,
        summaryOfChanges: 'Archivo preservado e integrado en el paquete corregido.',
        fixedIssues: fixedIssues.slice(0, 2),
      },
      {
        filePath: 'CORRECCIONES_ZARAVIA.md',
        summaryOfChanges: 'Reporte completo de cambios, recomendaciones y prompt verificado adjunto.',
        fixedIssues,
      },
    ],
    downloadUrl,
    downloadFileName: `zaravia-corregido-${stem}.zip`,
    generatedAt: new Date().toISOString(),
  };
}


