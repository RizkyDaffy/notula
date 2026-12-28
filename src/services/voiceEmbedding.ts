import type { VoiceProfile } from '../types/notula';

/**
 * Output of a speaker diarization + voice embedding engine for one recording.
 *
 * Replace the active engine via `registerVoiceEmbeddingEngine(myEngine)` to plug in
 * real multi-speaker diarization and neural voice embeddings (e.g. ECAPA-TDNN,
 * pyannote, sherpa-onnx, or a backend API) without modifying any UI or storage code.
 */
export interface SpeakerSegmentDraft {
  /** Temporary engine-local label such as "Profile 1" (never used for cross-recording matching). */
  label: string;
  startSec: number;
  endSec: number;
  /** Real voice embedding vector. Leave `null` when no neural embedding engine is installed. */
  embedding: number[] | null;
  embeddingModel?: string;
  /** Optional isolated audio clip for this speaker; falls back to the recording clip if omitted. */
  sampleBlob?: Blob;
  sampleMimeType?: string;
  /** Normalized waveform amplitude peaks (0..1) for the preview player bar. */
  waveformPeaks?: number[];
}

export interface AnalyzeRecordingInput {
  audioBlob: Blob;
  mimeType: string;
  durationSec: number;
  waveformPeaks: number[];
}

export interface VoiceEmbeddingEngine {
  readonly name: string;
  readonly supportsMultiSpeaker: boolean;
  readonly supportsNeuralEmbedding: boolean;
  /** Minimum cosine similarity required to match an existing profile (conservative to avoid false guesses). */
  readonly matchThreshold: number;
  analyzeRecording(input: AnalyzeRecordingInput): Promise<SpeakerSegmentDraft[]>;
}

/**
 * Computes cosine similarity in [-1, 1] between two equal-length embedding vectors.
 * Returns null if either vector is missing, empty, mismatched, or zero-magnitude.
 */
export function cosineSimilarity(a: number[] | null, b: number[] | null): number | null {
  if (!a || !b || a.length === 0 || a.length !== b.length) return null;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const va = a[i];
    const vb = b[i];
    if (!Number.isFinite(va) || !Number.isFinite(vb)) return null;
    dot += va * vb;
    magA += va * va;
    magB += vb * vb;
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom === 0) return null;
  return dot / denom;
}

export interface ProfileMatchResult {
  profile: VoiceProfile | null;
  similarity: number | null;
}

/**
 * Matches a speaker embedding strictly by cosine similarity against stored profile embeddings.
 * NEVER matches by temporary label order ("Profile 1", "Profile 2", etc.).
 * Returns `profile: null` when embedding is missing or best similarity < threshold.
 */
export function matchSpeakerProfile(
  embedding: number[] | null,
  existingProfiles: VoiceProfile[],
  threshold: number
): ProfileMatchResult {
  if (!embedding || embedding.length === 0) {
    return { profile: null, similarity: null };
  }

  let bestProfile: VoiceProfile | null = null;
  let bestScore = -Infinity;

  for (const profile of existingProfiles) {
    const score = cosineSimilarity(embedding, profile.embedding);
    if (score !== null && score > bestScore) {
      bestScore = score;
      bestProfile = profile;
    }
  }

  if (!bestProfile || bestScore < threshold) {
    return { profile: null, similarity: Number.isFinite(bestScore) ? bestScore : null };
  }

  return { profile: bestProfile, similarity: bestScore };
}

/**
 * Default pluggable placeholder engine.
 *
 * TODO(diarization-agent): Replace this with a real speaker diarization + voice embedding
 * engine via `registerVoiceEmbeddingEngine(...)`. Until then, each saved recording produces
 * one real-audio speaker draft with `embedding: null`, so the app never guesses names and
 * always creates a unique permanent `Guest #<id> (ID)` profile ready for identification.
 */
const placeholderCaptureEngine: VoiceEmbeddingEngine = {
  name: 'unconfigured-local-stub',
  supportsMultiSpeaker: false,
  supportsNeuralEmbedding: false,
  matchThreshold: 0.86,
  async analyzeRecording(input: AnalyzeRecordingInput): Promise<SpeakerSegmentDraft[]> {
    return [
      {
        label: 'Profile 1',
        startSec: 0,
        endSec: Math.max(1, input.durationSec),
        embedding: null,
        sampleBlob: input.audioBlob,
        sampleMimeType: input.mimeType,
        waveformPeaks: input.waveformPeaks,
      },
    ];
  },
};

let activeEngine: VoiceEmbeddingEngine = placeholderCaptureEngine;

export function getVoiceEmbeddingEngine(): VoiceEmbeddingEngine {
  return activeEngine;
}

export function registerVoiceEmbeddingEngine(engine: VoiceEmbeddingEngine): void {
  activeEngine = engine;
}
