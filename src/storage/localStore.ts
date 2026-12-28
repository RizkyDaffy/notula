import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  DEFAULT_VOCAB,
  DEFAULT_VOICES,
  type AskAiMessage,
  type NotulaSettings,
  type RecordingItem,
  type UserProfile,
  type VoiceProfile,
} from '../types/notula';

export const STORAGE_KEYS = {
  initialized: 'notula_initialized_v2',
  settings: 'notula_settings_v1',
  recordings: 'notula_recordings_v1',
  deleted: 'notula_recently_deleted_v1',
  voices: 'notula_voices_v1',
  voiceProfiles: 'notula_voice_profiles_v1',
  vocab: 'notula_vocab_v1',
  profile: 'notula_profile_v1',
  askAiHistory: 'notula_ask_ai_history_v1',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(): NotulaSettings {
  const saved = readJson<Partial<NotulaSettings> & { captureMode?: string }>(
    STORAGE_KEYS.settings,
    {}
  );
  // Migrate deprecated 'Online meeting' capture mode to 'In-person'
  const normalizedCaptureMode =
    saved.captureMode === 'Upload' ? 'Upload' : 'In-person';
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    captureMode: normalizedCaptureMode,
  };
}

export function saveSettings(settings: NotulaSettings): boolean {
  return writeJson(STORAGE_KEYS.settings, settings);
}

/**
 * Filters out deprecated 'apps' entries while preserving all real recorder/call items.
 * Never re-seeds sample recordings once initialized.
 */
export function loadRecordings(): RecordingItem[] {
  const isInitialized = readJson<boolean>(STORAGE_KEYS.initialized, false);
  const stored = readJson<Array<RecordingItem & { category?: string }> | null>(
    STORAGE_KEYS.recordings,
    null
  );

  if (isInitialized && Array.isArray(stored)) {
    return stored.filter(
      (item): item is RecordingItem => item.category === 'recorder' || item.category === 'calls'
    );
  }

  writeJson(STORAGE_KEYS.initialized, true);
  if (Array.isArray(stored)) {
    return stored.filter(
      (item): item is RecordingItem => item.category === 'recorder' || item.category === 'calls'
    );
  }

  const empty: RecordingItem[] = [];
  writeJson(STORAGE_KEYS.recordings, empty);
  return empty;
}

export function saveRecordings(recordings: RecordingItem[]): boolean {
  writeJson(STORAGE_KEYS.initialized, true);
  return writeJson(STORAGE_KEYS.recordings, recordings);
}

export function loadDeletedRecordings(): RecordingItem[] {
  const stored = readJson<Array<RecordingItem & { category?: string }> | null>(
    STORAGE_KEYS.deleted,
    null
  );
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (item): item is RecordingItem => item.category === 'recorder' || item.category === 'calls'
  );
}

export function saveDeletedRecordings(items: RecordingItem[]): boolean {
  return writeJson(STORAGE_KEYS.deleted, items);
}

export function loadVoices(): string[] {
  const stored = readJson<string[] | null>(STORAGE_KEYS.voices, null);
  return Array.isArray(stored) ? stored : DEFAULT_VOICES;
}

export function saveVoices(voices: string[]): boolean {
  return writeJson(STORAGE_KEYS.voices, voices);
}

export function loadVocab(): string[] {
  const stored = readJson<string[] | null>(STORAGE_KEYS.vocab, null);
  return Array.isArray(stored) ? stored : DEFAULT_VOCAB;
}

export function saveVocab(vocab: string[]): boolean {
  return writeJson(STORAGE_KEYS.vocab, vocab);
}

export function loadProfile(): UserProfile {
  const stored = readJson<Partial<UserProfile>>(STORAGE_KEYS.profile, {});
  return { ...DEFAULT_PROFILE, ...stored };
}

export function saveProfile(profile: UserProfile): boolean {
  return writeJson(STORAGE_KEYS.profile, profile);
}

/**
 * Loads persisted real VoiceProfile records (defaults to empty array — never seeds dummy profiles).
 */
export function loadVoiceProfiles(): VoiceProfile[] {
  const stored = readJson<unknown>(STORAGE_KEYS.voiceProfiles, []);
  if (!Array.isArray(stored)) return [];
  return stored.filter((item): item is VoiceProfile => {
    if (!item || typeof item !== 'object') return false;
    const candidate = item as Partial<VoiceProfile>;
    return (
      typeof candidate.id === 'string' &&
      typeof candidate.guestCode === 'string' &&
      (candidate.status === 'unregistered' || candidate.status === 'registered')
    );
  });
}

export function saveVoiceProfiles(profiles: VoiceProfile[]): boolean {
  return writeJson(STORAGE_KEYS.voiceProfiles, profiles);
}

type AskAiHistoryMap = Record<string, AskAiMessage[]>;

function readAskAiHistoryMap(): AskAiHistoryMap {
  const stored = readJson<unknown>(STORAGE_KEYS.askAiHistory, {});
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
  return stored as AskAiHistoryMap;
}

export function loadAskAiHistory(recordingKey: string): AskAiMessage[] {
  const map = readAskAiHistoryMap();
  const list = map[recordingKey];
  return Array.isArray(list) ? list : [];
}

export function saveAskAiHistory(recordingKey: string, messages: AskAiMessage[]): boolean {
  const map = readAskAiHistoryMap();
  // Strip any oversized binary attachment data before storing
  map[recordingKey] = messages.slice(-60).map((msg) => ({
    ...msg,
    attachments: msg.attachments?.map((a) => ({
      id: a.id,
      name: a.name,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
    })),
  }));
  return writeJson(STORAGE_KEYS.askAiHistory, map);
}

export function migrateAskAiHistory(fromKey: string, toKey: string): void {
  const map = readAskAiHistoryMap();
  const list = map[fromKey];
  if (Array.isArray(list) && list.length > 0) {
    map[toKey] = list;
  }
  delete map[fromKey];
  writeJson(STORAGE_KEYS.askAiHistory, map);
}

export function clearAskAiHistory(recordingKey: string): void {
  const map = readAskAiHistoryMap();
  delete map[recordingKey];
  writeJson(STORAGE_KEYS.askAiHistory, map);
}


