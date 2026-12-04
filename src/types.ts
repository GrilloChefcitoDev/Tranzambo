export type AgeGroup = 'child' | 'teen' | 'adult' | 'senior';

export type AvatarFrameId = 'none' | 'coral' | 'gold' | 'cobalt' | 'emerald' | 'prism';
export type BannerKind = 'color' | 'image' | 'gif' | 'video';

export interface AuthorIdentity {
  id: string;
  username: string;
  occupation: string;
  bio: string;
  avatarUrl: string;
  avatarFrame: AvatarFrameId;
  bannerUrl: string;
  bannerKind: BannerKind;
  bannerColor: string;
  customStatus: string;
  createdAt?: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  ageGroup: AgeGroup;
  occupation: string;
  bio: string;
  avatarUrl: string;
  avatarFrame: AvatarFrameId;
  bannerUrl: string;
  bannerKind: BannerKind;
  bannerColor: string;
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
  authorAgeGroup: AgeGroup;
  authorAvatar?: string;
  authorFrame?: AvatarFrameId;
  authorBannerUrl?: string;
  authorBannerKind?: BannerKind;
  authorBannerColor?: string;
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
  authorFrame?: AvatarFrameId;
  text: string;
  createdAt: string;
}

export interface WallComment {
  id: string;
  authorId: string;
  authorName: string;
  authorOccupation: string;
  authorAvatar?: string;
  authorFrame?: AvatarFrameId;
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
  findings: ImprovementFinding[];
  subAgents: ImproverSubAgentReport[];
  createdAt: string;
}

