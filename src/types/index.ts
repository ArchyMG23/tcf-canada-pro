export type TcfModuleCode = 'CO' | 'CE' | 'EO' | 'EE';

export type SubscriptionPlanCode = 'BRONZE' | 'SILVER' | 'GOLD';

export type ContentStatus = 'draft' | 'published' | 'unpublished' | 'archived';

export type UserRole = 'candidate' | 'admin' | 'super_admin';

export type StorageBucketName =
  | 'exercise-media'
  | 'correction-media'
  | 'oral-recordings'
  | 'student-uploads';

export type MediaAssetType = 'pdf' | 'image' | 'audio' | 'video';

export interface SubscriptionPlan {
  code: SubscriptionPlanCode;
  name: string;
  priceFcfa: number;
  priceFormatted: string;
  durationLabel: string;
  durationDays: number;
  description: string;
  includedModules: TcfModuleCode[];
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  targetNclc: number | null;
  role: UserRole;
  createdAt: string;
}

export interface RegisteredDevice {
  id: string;
  userId: string;
  deviceFingerprint: string;
  deviceLabel: string;
  userAgent: string;
  isActive: boolean;
  registeredAt: string;
  lastSeenAt: string;
}

export interface CandidateSubscription {
  id: string;
  userId: string;
  planCode: SubscriptionPlanCode;
  status: 'pending_payment' | 'active' | 'expired' | 'cancelled';
  startedAt: string | null;
  expiresAt: string | null;
  paymentReference: string | null;
  serverVerifiedAt: string | null;
}

export interface ExamCategory {
  id: string;
  moduleCode: TcfModuleCode;
  name: string;
  description: string | null;
  sortOrder: number;
}

export interface ExerciseSeries {
  id: string;
  moduleCode: TcfModuleCode;
  categoryId: string | null;
  title: string;
  description: string | null;
  status: ContentStatus;
  exerciseCount: number;
  updatedAt: string;
}

export interface QuestionOption {
  id: string;
  label: string;
  text: string;
}

export interface ExerciseQuestion {
  id: string;
  exerciseId: string;
  sortOrder: number;
  prompt: string;
  options: QuestionOption[];
  audioUrl: string | null;
  imageUrl: string | null;
  documentUrl: string | null;
  points: number | null;
}

export interface ExerciseResource {
  label: string;
  url: string;
  type: MediaAssetType;
}

export interface Exercise {
  id: string;
  seriesId: string | null;
  moduleCode: TcfModuleCode;
  taskNumber: 1 | 2 | 3 | null;
  title: string;
  instructions: string;
  methodology?: string | null;
  modelResponse?: string | null;
  resources?: ExerciseResource[];
  status: ContentStatus;
  durationSeconds: number | null;
  preparationSeconds: number | null;
  minWords: number | null;
  maxWords: number | null;
  audioUrl: string | null;
  documentUrl: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  questions: ExerciseQuestion[];
  updatedAt: string;
}

export interface Correction {
  id: string;
  exerciseId: string;
  title: string;
  body: string;
  modelResponse: string | null;
  answerKey: Record<string, string> | null;
  mediaPath?: string | null;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  bucket: string;
  path: string;
  fileName: string;
  assetType: MediaAssetType;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface ExamSession {
  id: string;
  userId: string;
  moduleCode: TcfModuleCode;
  exerciseId: string | null;
  exerciseTitle: string;
  status: 'in_progress' | 'submitted' | 'evaluated';
  startedAt: string;
  completedAt: string | null;
}

export interface SkillBreakdown {
  skillLabel: string;
  scoreLabel: string;
  percentage: number | null;
}

export interface ExamResult {
  id: string;
  sessionId: string;
  userId: string;
  candidateName: string;
  candidateEmail: string;
  moduleCode: TcfModuleCode;
  date: string;
  scoreValue: number | null;
  scoreScaleMax: number | null;
  percentage: number | null;
  isOfficialResult: boolean;
  skills: SkillBreakdown[];
  feedback: string | null;
}

export interface OralRecordingRecord {
  id: string;
  userId: string;
  exerciseId: string | null;
  exerciseTitle: string;
  taskNumber: 1 | 2 | 3 | null;
  storagePath: string;
  durationSeconds: number;
  createdAt: string;
  feedbackStatus: 'pending' | 'reviewed';
}

export interface ServerConfigStatus {
  supabaseProjectRef: string;
  supabaseRegion: string;
  clientConfigured: boolean;
  serverAdminConfigured: boolean;
  paymentProviderConfigured: boolean;
}

export interface NclcBandRow {
  nclc: string;
  coMin: number;
  coMax: number;
  ceMin: number;
  ceMax: number;
  eeMin: number;
  eeMax: number;
  eoMin: number;
  eoMax: number;
}

export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
  pendingIntegration?: boolean;
}
