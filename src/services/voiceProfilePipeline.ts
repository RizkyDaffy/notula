import { saveVoiceSampleClip } from '../storage/audioStore';
import type { RecordingItem, TranscriptSegment, VoiceProfile } from '../types/notula';
import {
  getVoiceEmbeddingEngine,
  matchSpeakerProfile,
  type SpeakerSegmentDraft,
} from './voiceEmbedding';

/**
 * Generates a unique, permanent 4-digit guest code (e.g. "3241") not already in use.
 * Falls back to 5+ digits if the 4-digit space becomes crowded.
 */
export function generateUniqueGuestCode(existingProfiles: VoiceProfile[]): string {
  const used = new Set(existingProfiles.map((p) => p.guestCode));
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    if (!used.has(code)) return code;
  }
  return String(Date.now()).slice(-6);
}

/**
 * Resamples raw waveform peaks into a compact fixed bar array for Voice Profile players.
 */
export function normalizeSampleBars(peaks: number[] | undefined, barCount = 20): number[] {
  if (!peaks || peaks.length === 0) {
    return Array.from({ length: barCount }, () => 0.22);
  }
  if (peaks.length === barCount) {
    return peaks.map((v) => Math.max(0.14, Math.min(1, v)));
  }
  const out: number[] = [];
  const step = peaks.length / barCount;
  for (let i = 0; i < barCount; i += 1) {
    const start = Math.floor(i * step);
    const end = Math.min(peaks.length, Math.max(start + 1, Math.floor((i + 1) * step)));
    let maxVal = 0.14;
    for (let j = start; j < end; j += 1) {
      if (peaks[j] > maxVal) maxVal = peaks[j];
    }
    out.push(Number(Math.min(1, maxVal).toFixed(3)));
  }
  return out;
}

export interface ProcessSpeakersResult {
  nextProfiles: VoiceProfile[];
  /** Maps temporary engine labels (e.g. "Profile 1") to permanent display names. */
  labelToDisplayName: Record<string, string>;
  /** Updated transcript attributing segments to matched registered names or Guest IDs. */
  attributedTranscript: TranscriptSegment[];
  createdGuestCount: number;
  matchedRegisteredCount: number;
}

export interface ProcessSpeakersInput {
  recording: RecordingItem;
  audioBlob: Blob;
  mimeType: string;
  transcript: TranscriptSegment[];
  existingProfiles: VoiceProfile[];
}

/**
 * Pipeline invoked right after a new recording is saved:
 * 1. Calls the pluggable `VoiceEmbeddingEngine.analyzeRecording(...)`.
 * 2. Matches each speaker STRICTLY by embedding similarity (never label order).
 * 3. Creates a permanent `Guest #<id> (ID)` profile if below threshold or embedding is null.
 * 4. Persists the speaker's real audio sample into IndexedDB (`voice_samples`).
 * 5. Attributes the NEW recording's transcript with matched names or Guest labels.
 */
export async function processRecordingSpeakers(
  input: ProcessSpeakersInput
): Promise<ProcessSpeakersResult> {
  const engine = getVoiceEmbeddingEngine();
  const drafts: SpeakerSegmentDraft[] = await engine.analyzeRecording({
    audioBlob: input.audioBlob,
    mimeType: input.mimeType,
    durationSec: input.recording.durationSec,
    waveformPeaks: input.recording.waveformPeaks ?? [],
  });

  const nextProfiles: VoiceProfile[] = existingProfilesClone(input.existingProfiles);
  const labelToDisplayName: Record<string, string> = {};
  let createdGuestCount = 0;
  let matchedRegisteredCount = 0;

  for (let i = 0; i < drafts.length; i += 1) {
    const draft = drafts[i];
    const { profile: matched } = matchSpeakerProfile(
      draft.embedding,
      nextProfiles,
      engine.matchThreshold
    );

    if (matched) {
      const displayName =
        matched.status === 'registered' && matched.name
          ? matched.name
          : `Guest #${matched.guestCode} (ID)`;
      labelToDisplayName[draft.label] = displayName;
      if (matched.status === 'registered') matchedRegisteredCount += 1;

      const idx = nextProfiles.findIndex((p) => p.id === matched.id);
      if (idx !== -1) {
        const hasMeeting = matched.meetingIds.includes(input.recording.id);
        const updatedMeetingIds = hasMeeting
          ? matched.meetingIds
          : [input.recording.id, ...matched.meetingIds];
        nextProfiles[idx] = {
          ...matched,
          meetingIds: updatedMeetingIds,
          meetingCount: updatedMeetingIds.length,
          meetingTitle: input.recording.title,
          lastSeenAt: Math.max(matched.lastSeenAt, input.recording.createdAt),
        };
      }
      continue;
    }

    // No match (or embedding engine not installed yet) -> create a new permanent Guest profile
    const guestCode = generateUniqueGuestCode(nextProfiles);
    const profileId = `vp-${Date.now()}-${i}-${guestCode}`;
    const sampleBlob = draft.sampleBlob ?? input.audioBlob;
    const sampleMimeType = draft.sampleMimeType ?? input.mimeType;
    const sampleAudioId = `vs-${profileId}`;

    let savedSampleId: string | null = null;
    try {
      await saveVoiceSampleClip(sampleAudioId, sampleBlob, sampleMimeType);
      savedSampleId = sampleAudioId;
    } catch {
      savedSampleId = null;
    }

    const durationSec = Math.max(
      1,
      Math.round(draft.endSec - draft.startSec) || input.recording.durationSec || 1
    );

    const newProfile: VoiceProfile = {
      id: profileId,
      guestCode,
      name: null,
      status: 'unregistered',
      embedding: draft.embedding ? [...draft.embedding] : null,
      embeddingModel: draft.embeddingModel,
      sampleAudioId: savedSampleId,
      sampleDurationSec: durationSec,
      waveformPeaks: normalizeSampleBars(draft.waveformPeaks ?? input.recording.waveformPeaks),
      meetingTitle: input.recording.title,
      meetingIds: [input.recording.id],
      meetingCount: 1,
      lastSeenAt: input.recording.createdAt,
      createdAt: Date.now(),
    };

    nextProfiles.unshift(newProfile);
    labelToDisplayName[draft.label] = `Guest #${guestCode} (ID)`;
    createdGuestCount += 1;
  }

  // Attribute ONLY this newly saved recording's transcript (older transcripts are never mutated)
  const fallbackName =
    Object.values(labelToDisplayName)[0] ?? undefined;
  const attributedTranscript = input.transcript.map((seg) => ({
    ...seg,
    speaker: labelToDisplayName[seg.speaker] ?? fallbackName ?? seg.speaker,
  }));

  return {
    nextProfiles,
    labelToDisplayName,
    attributedTranscript,
    createdGuestCount,
    matchedRegisteredCount,
  };
}

function existingProfilesClone(list: VoiceProfile[]): VoiceProfile[] {
  return list.map((item) => ({
    ...item,
    meetingIds: [...item.meetingIds],
    waveformPeaks: [...item.waveformPeaks],
    embedding: item.embedding ? [...item.embedding] : null,
  }));
}

export function formatVoiceProfileDate(timestampMs: number): string {
  const date = new Date(timestampMs);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
