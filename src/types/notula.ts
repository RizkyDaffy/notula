export type AppLanguage = 'English' | 'Bahasa Indonesia' | 'Español' | '日本語';
export type AppearanceMode = 'System' | 'Light' | 'Dark';
export type CaptureMode = 'In-person' | 'Upload';
export type AudioFormat = 'M4A' | 'WAV' | 'MP3';
export type AudioQuality = 'Standard' | 'High' | 'Lossless';
export type AutoDeleteWindow = 'Never' | '7 days' | '30 days' | '90 days';
export type RecordingCategory = 'recorder' | 'calls';
export type HomeTab = 'all' | RecordingCategory;
export type ExportFormat = 'JSON' | 'Markdown' | 'PDF';
export type MinutesTemplate = 'Standard' | 'Executive Summary' | 'Action Items' | 'Detailed Notes';
export type SortOption = 'newest' | 'oldest' | 'longest' | 'shortest' | 'title';
export type ContentFilter = 'all' | 'transcript' | 'markers';

export type ScreenId = 'home' | 'settings' | 'subpage' | 'record';
export type RecordScreenMode = 'live' | 'saved';
export type TranscriptViewState = 'closed' | 'full' | 'minimized';

export type SubpageRoute =
  | 'profile'
  | 'plan'
  | 'voices'
  | 'vocab'
  | 'template'
  | 'del-synced'
  | 'rec-deleted'
  | 'export'
  | 'privacy';

export interface TranscriptSegment {
  id: string;
  speaker: string;
  text: string;
  startSec: number;
  endSec: number;
  isFinal: boolean;
}

export interface RecordingMarker {
  id: string;
  timeSec: number;
  label?: string;
}

export interface RecordingItem {
  id: string;
  title: string;
  date: string;
  createdAt: number;
  durationSec: number;
  duration: string;
  category: RecordingCategory;
  hasAudio?: boolean;
  mimeType?: string;
  sizeBytes?: number;
  waveformPeaks?: number[];
  transcript?: TranscriptSegment[];
  transcriptLanguage?: string;
  markers?: RecordingMarker[];
  synced?: boolean;
  deletedAt?: number;
}

export interface NotulaSettings {
  isPro: boolean;
  language: AppLanguage;
  appearance: AppearanceMode;
  chatModelId: string;
  voiceModelId: string;
  captureMode: CaptureMode;
  microphone: string;
  muteAppSounds: boolean;
  nameManually: boolean;
  consentReminder: boolean;
  format: AudioFormat;
  quality: AudioQuality;
  spokenLanguage: string;
  identifySpeakers: boolean;
  summaryLanguage: string;
  draftMinutes: boolean;
  extractActions: boolean;
  minutesTemplate: MinutesTemplate;
  autoDeleteAudio: AutoDeleteWindow;
  localEncryption: boolean;
  optOutAITraining: boolean;
}

export interface UserProfile {
  name: string;
  email: string;
}

export interface ModelSpec {
  id: string;
  name: string;
  builtIn: boolean;
  sizeMB: number;
  label: string;
  kind: 'chat' | 'voice';
}

export interface ToastMessage {
  id: number;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export type RecorderState =
  | 'idle'
  | 'requesting'
  | 'recording'
  | 'stopping'
  | 'denied'
  | 'unsupported'
  | 'error';

export type PlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export type VoiceProfileStatus = 'unregistered' | 'registered';
export type VoiceProfileFilter = 'all' | 'unregistered' | 'registered';

export interface VoiceProfile {
  id: string;
  guestCode: string;
  name: string | null;
  status: VoiceProfileStatus;
  embedding: number[] | null;
  embeddingModel?: string;
  sampleAudioId: string | null;
  sampleDurationSec: number;
  waveformPeaks: number[];
  meetingTitle: string;
  meetingIds: string[];
  meetingCount: number;
  lastSeenAt: number;
  createdAt: number;
}

export interface AskAiAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
}

export interface AskAiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
  action?: string;
  attachments?: Array<Pick<AskAiAttachment, 'id' | 'name' | 'mimeType' | 'sizeBytes'>>;
  error?: boolean;
  errorMessage?: string;
}

export interface ActiveSheetState {
  kind:
    | 'models'
    | 'select'
    | 'rename'
    | 'upgrade'
    | 'discard-recording'
    | 'delete-recording-confirm'
    | 'filter'
    | 'record-more'
    | 'voice-assign'
    | 'voice-delete-confirm'
    | 'voice-filter';
  selectTitle?: string;
  selectOptions?: SelectOption[];
  selectValue?: string;
  onSelect?: (val: string) => void;
  recording?: RecordingItem;
  voiceProfile?: VoiceProfile;
}

export interface SpotlightState {
  recordingId: string;
  rect: { left: number; top: number; width: number; height: number };
}

export const DEFAULT_SETTINGS: NotulaSettings = {
  isPro: false,
  language: 'English',
  appearance: 'System',
  chatModelId: 'notula-lite-flash',
  voiceModelId: 'notula-browser-mic',
  captureMode: 'In-person',
  microphone: 'Default Microphone',
  muteAppSounds: true,
  nameManually: false,
  consentReminder: true,
  format: 'M4A',
  quality: 'Standard',
  spokenLanguage: 'Auto-detect',
  identifySpeakers: true,
  summaryLanguage: 'Same as meeting',
  draftMinutes: true,
  extractActions: true,
  minutesTemplate: 'Standard',
  autoDeleteAudio: 'Never',
  localEncryption: false,
  optOutAITraining: true,
};

export const CHAT_MODELS: ModelSpec[] = [
  { id: 'notula-lite-flash', name: 'Notula-Lite Flash', builtIn: true, sizeMB: 0, label: '', kind: 'chat' },
  { id: 'notula-pro-4b', name: 'Notula-Pro 4B', builtIn: false, sizeMB: 2450, label: '2.4 GB', kind: 'chat' },
  { id: 'llama-3-2-3b', name: 'Llama 3.2 3B', builtIn: false, sizeMB: 1940, label: '1.9 GB', kind: 'chat' },
  { id: 'gemma-3-4b', name: 'Gemma 3 4B', builtIn: false, sizeMB: 2560, label: '2.5 GB', kind: 'chat' },
  { id: 'qwen-2-5-3b', name: 'Qwen 2.5 3B', builtIn: false, sizeMB: 1840, label: '1.8 GB', kind: 'chat' },
];

export const VOICE_MODELS: ModelSpec[] = [
  { id: 'notula-browser-mic', name: 'Device Audio Capture', builtIn: true, sizeMB: 0, label: '', kind: 'voice' },
  { id: 'whisper-large-v3', name: 'Whisper Large v3', builtIn: false, sizeMB: 1536, label: '1.5 GB', kind: 'voice' },
  { id: 'whisper-medium', name: 'Whisper Medium', builtIn: false, sizeMB: 770, label: '770 MB', kind: 'voice' },
  { id: 'whisper-small', name: 'Whisper Small', builtIn: false, sizeMB: 245, label: '245 MB', kind: 'voice' },
  { id: 'whisper-base', name: 'Whisper Base', builtIn: false, sizeMB: 74, label: '74 MB', kind: 'voice' },
  { id: 'parakeet-tdt-0-6b', name: 'Parakeet TDT 0.6B', builtIn: false, sizeMB: 600, label: '600 MB', kind: 'voice' },
  { id: 'sensevoice-small', name: 'SenseVoice Small', builtIn: false, sizeMB: 230, label: '230 MB', kind: 'voice' },
];

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Alex Pratama',
  email: 'alex@notula.app',
};

export const DEFAULT_VOICES: string[] = ['Alex Pratama', 'Nadia Kusuma'];
export const DEFAULT_VOCAB: string[] = ['Notula', 'OKR', 'Roadmap'];
