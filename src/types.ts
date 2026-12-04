export type AgeGroup = 'child' | 'teen' | 'adult' | 'senior';

export type AvatarFrameId =
  | 'none'
  | 'doble_corona'
  | 'mariposa_prisma'
  | 'eclipse_orbital'
  | 'llama_forja'
  | 'cristal_cyber'
  | 'corona_laurel'
  | 'onda_sonora'
  // Legacy aliases mapped automatically to rich frames
  | 'coral'
  | 'gold'
  | 'cobalt'
  | 'emerald'
  | 'prism';

export type BannerKind = 'color' | 'image' | 'gif' | 'video';

export interface CustomFrameRecipe {
  id: string;
  name: string;
  tagline: string;
  rationale: string;
  discordComparison: string;
  qualityScore: number;
  outerStyle:
    | 'astrolabe'
    | 'prism_wings'
    | 'orbital_rings'
    | 'forge_crest'
    | 'crystal_hex'
    | 'laurel_crown'
    | 'harmonic_bars';
  innerStyle: 'gradient_seal' | 'faceted_bevel' | 'dashed_telemetry' | 'double_trim';
  accentMotif: 'prisma_star' | 'gem_facets' | 'orbital_moons' | 'spark_nodes' | 'corner_blades';
  motionMode: 'orbit' | 'prism_breathe' | 'pulse' | 'radiant_shimmer';
  cornerCount: number;
  orbitCount: number;
  ringThickness: number;
  glowIntensity: number;
  defaultPrimary: string;
  defaultSecondary: string;
}

export interface FrameSubagentIteration {
  round: number;
  agentName: string;
  stageLabel: string;
  critiqueOrAction: string;
  score: number;
}

export interface FrameDesignResult {
  recipe: CustomFrameRecipe;
  iterations: FrameSubagentIteration[];
  createdAt: string;
}

export interface MediaAdjust {
  scale: number; // 1.0 to 2.2
  posX: number;  // 0 to 100 (%)
  posY: number;  // 0 to 100 (%)
}

export interface AuthorIdentity {
  id: string;
  username: string;
  occupation: string;
  occupations?: string[];
  bio: string;
  avatarUrl: string;
  avatarAdjust?: MediaAdjust;
  avatarFrame: AvatarFrameId;
  frameColorPrimary?: string;
  frameColorSecondary?: string;
  customFrameRecipe?: CustomFrameRecipe;
  bannerUrl: string;
  bannerKind: BannerKind;
  bannerColor: string;
  bannerAdjust?: MediaAdjust;
  customStatus: string;
  createdAt?: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  ageGroup: AgeGroup;
  occupation: string;
  occupations?: string[];
  bio: string;
  avatarUrl: string;
  avatarAdjust?: MediaAdjust;
  avatarFrame: AvatarFrameId;
  frameColorPrimary?: string;
  frameColorSecondary?: string;
  customFrameRecipe?: CustomFrameRecipe;
  bannerUrl: string;
  bannerKind: BannerKind;
  bannerColor: string;
  bannerAdjust?: MediaAdjust;
  customStatus: string;
  createdAt: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface IdeaPackage {
  id: string;
  randomName: string;
  situation: string;
  elements: [string, string, string, string];
  mechanic: string;
  channel: string;
  relatedThemes: string[];
  toneSummary: string;
  sources: GroundingSource[];
}

export interface RouletteSlice {
  id: string;
  label: string;
  channel: string;
  color: string;
  textColor: string;
  ideaPackage: IdeaPackage;
}

export interface SubAgentReport {
  id: string;
  channelName: string;
  focus: string;
  status: 'completed' | 'fallback';
  itemsFound: number;
  sourcesCount: number;
  durationMs: number;
}

export interface RouletteGenerationResult {
  slices: RouletteSlice[];
  agentReports: SubAgentReport[];
  adaptedFor: {
    ageGroup: AgeGroup;
    occupation: string;
  };
  generatedAt: string;
}

export type MediaKind = 'image' | 'gif' | 'video' | 'audio' | 'archive' | 'none';

export interface Publication {
  id: string;
  authorId: string;
  authorName: string;
  authorOccupation: string;
  authorOccupations?: string[];
  authorAgeGroup: AgeGroup;
  authorAvatar?: string;
  authorAvatarAdjust?: MediaAdjust;
  authorFrame?: AvatarFrameId;
  authorFramePrimary?: string;
  authorFrameSecondary?: string;
  authorCustomFrameRecipe?: CustomFrameRecipe;
  authorBannerUrl?: string;
  authorBannerKind?: BannerKind;
  authorBannerColor?: string;
  authorBannerAdjust?: MediaAdjust;
  authorBio?: string;
  authorStatus?: string;
  title: string;
  category: string;
  relatedThemes: string[];
  description: string;
  ideaSummary: string;
  mediaUrl: string;
  mediaKind: MediaKind;
  mediaName: string;
  mediaSize: number;
  likes: string[];
  ratings: Record<string, number>; // userId -> 1..10 score
  commentCount?: number;
  createdAt: string;
}

export interface RatedIdeaRecord {
  id: string;
  ideaName: string;
  situation: string;
  elements: string[];
  mechanic: string;
  themes: string[];
  ratings: Record<string, number>;
  createdAt: string;
}

export interface PublicationComment {
  id: string;
  publicationId: string;
  authorId: string;
  authorName: string;
  authorOccupation: string;
  authorAvatar?: string;
  authorAvatarAdjust?: MediaAdjust;
  authorFrame?: AvatarFrameId;
  authorFramePrimary?: string;
  authorFrameSecondary?: string;
  text: string;
  createdAt: string;
}

export interface WallComment {
  id: string;
  authorId: string;
  authorName: string;
  authorOccupation: string;
  authorAvatar?: string;
  authorAvatarAdjust?: MediaAdjust;
  authorFrame?: AvatarFrameId;
  authorFramePrimary?: string;
  authorFrameSecondary?: string;
  topicTag: string;
  text: string;
  createdAt: string;
}

export type MusicGenre = 'lofi' | 'pop' | 'rock' | 'salsa' | 'classical' | 'ambient';

export type FindingStatus = 'pendiente' | 'en_curso' | 'resuelto';
export type FindingCategory = 'error' | 'design' | 'strategy' | 'identity' | 'maintenance';
export type FindingSeverity = 'alta' | 'media' | 'baja';

export interface FindingDeepDive {
  detailedExplanation: string;
  implementationSteps: string[];
  implementationPrompt: string;
  generatedAt: string;
}

export interface ImprovementFinding {
  id: string;
  agentName: string;
  category: FindingCategory;
  severity: FindingSeverity;
  title: string;
  summary: string;
  recommendation: string;
  status: FindingStatus;
  deepDive?: FindingDeepDive;
}

export interface ImproverSubAgentReport {
  id: string;
  agentName: string;
  role: string;
  status: 'completed' | 'fallback';
  findingsCount: number;
  durationMs: number;
}

export interface AppliedFileChange {
  filePath: string;
  summaryOfChanges: string;
  fixedIssues: string[];
}

export interface RemediationResult {
  appliedSummary: string;
  appliedChanges: AppliedFileChange[];
  downloadUrl: string;
  downloadFileName: string;
  rawDownloadUrl?: string;
  rawDownloadFileName?: string;
  generatedAt: string;
}

export type ReformulatePreset =
  | 'equilibrada'
  | 'sorprendente'
  | 'practica'
  | 'breve'
  | 'divertida'
  | 'tecnica';

export interface ComparisonChangeItem {
  id: string;
  area: string;
  beforeText: string;
  afterText: string;
  changeReason: string;
  webContribution: string;
}

export interface ImprovedVersionSnapshot {
  versionNumber: number;
  preset: ReformulatePreset;
  presetLabel: string;
  customNote?: string;
  headline: string;
  elevatedConcept: string;
  improvedFullText: string;
  webResearchSummary: string;
  webInsights: string[];
  webSources: GroundingSource[];
  changes: ComparisonChangeItem[];
  createdAt: string;
}

export interface CustomIdeaVersion {
  id: string;
  name: string;
  sourceVersionNumber: number;
  selectedChangeIds: string[];
  customNote?: string;
  synthesizedText: string;
  keptChangesSummary: string[];
  createdAt: string;
}

export interface OriginalIdeaSnapshot {
  title: string;
  rawText: string;
  summary: string;
  weakPoints: string[];
}

export interface PromptSubagentContribution {
  agentName: string;
  focusArea: string;
  concreteOutput: string;
  impactCheck: string;
}

export interface PromptSubAnalysis {
  originalComment: string;
  detectedIntent: string;
  resolvedAmbiguities: string[];
  unpackedSpecifications: string[];
  webImprovementFindings: string[];
  webSources: GroundingSource[];
  subagentContributions: PromptSubagentContribution[];
  impactVerificationReport: string;
  iterationCount: number;
  updatedAt: string;
}

export interface ImprovementAudit {
  id: string;
  title: string;
  inputPreview: string;
  fileName?: string;
  hasUploadedFile?: boolean;
  remediation?: RemediationResult;
  detectedContentType: string;
  detectedLanguageOrMedium: string;
  maturityStage: string;
  overallFeedback: string;
  strengths: string[];
  verifiedMasterPrompt: string;
  promptVerificationNotes: string;
  promptSubAnalysis?: PromptSubAnalysis;
  findings: ImprovementFinding[];
  subAgents: ImproverSubAgentReport[];
  originalIdeaSnapshot?: OriginalIdeaSnapshot;
  versions?: ImprovedVersionSnapshot[];
  customVersions?: CustomIdeaVersion[];
  createdAt: string;
}
