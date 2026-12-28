import type { AudioFormat, AudioQuality } from '../types/notula';

export interface RecordedAudioResult {
  blob: Blob;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  waveformPeaks: number[];
}

function pickSupportedMimeType(preferredFormat: AudioFormat): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates: string[] =
    preferredFormat === 'M4A'
      ? ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
      : preferredFormat === 'WAV'
        ? ['audio/webm;codecs=pcm', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
        : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function qualityToBitrate(quality: AudioQuality): number {
  if (quality === 'Lossless') return 256000;
  if (quality === 'High') return 160000;
  return 96000;
}

/**
 * Wraps MediaRecorder + Web Audio AnalyserNode for genuine microphone capture,
 * live amplitude metering, and persisted waveform peak history.
 */
export class AudioRecorderSession {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private peaks: number[] = [];
  private mimeType = '';
  private startedAt = 0;

  async start(format: AudioFormat, quality: AudioQuality): Promise<void> {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      throw new DOMException('Recording is not supported in this browser.', 'NotSupportedError');
    }
    if (typeof MediaRecorder === 'undefined') {
      throw new DOMException('MediaRecorder is unavailable.', 'NotSupportedError');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    this.stream = stream;
    this.chunks = [];
    this.peaks = [];

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      try {
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.65;
        ctx.createMediaStreamSource(stream).connect(analyser);
        this.audioCtx = ctx;
        this.analyser = analyser;
        this.freqBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      } catch {
        // Metering is optional; keep MediaRecorder active
      }
    }

    const chosenMime = pickSupportedMimeType(format);
    const options: MediaRecorderOptions = {
      audioBitsPerSecond: qualityToBitrate(quality),
    };
    if (chosenMime) {
      options.mimeType = chosenMime;
    }

    const recorder = new MediaRecorder(stream, options);
    this.mimeType = recorder.mimeType || chosenMime || 'audio/webm';

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    this.mediaRecorder = recorder;
    this.startedAt = performance.now();
    recorder.start(250);
  }

  sampleAmplitude(): number {
    let amp = 0.06;
    if (this.analyser && this.freqBuffer) {
      this.analyser.getByteFrequencyData(this.freqBuffer);
      let sum = 0;
      for (let i = 0; i < this.freqBuffer.length; i += 1) {
        sum += this.freqBuffer[i];
      }
      const normalized = sum / (this.freqBuffer.length * 255);
      amp = Math.min(1, Math.max(0.06, normalized * 2.4));
    }
    this.peaks.push(amp);
    return amp;
  }

  getPeaks(): number[] {
    return this.peaks;
  }

  getStream(): MediaStream | null {
    return this.stream;
  }

  async stop(): Promise<RecordedAudioResult> {
    const recorder = this.mediaRecorder;
    const elapsedSec = Math.max(1, Math.round((performance.now() - this.startedAt) / 1000));
    const recordedPeaks = downsamplePeaks(this.peaks, 360);

    if (!recorder || recorder.state === 'inactive') {
      this.cleanup();
      throw new Error('No active recorder');
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        const finalType = recorder.mimeType || this.mimeType || 'audio/webm';
        resolve(new Blob(this.chunks, { type: finalType }));
      };
      recorder.onerror = () => {
        reject(new Error('Audio capture failed'));
      };
      try {
        recorder.stop();
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to stop recorder'));
      }
    });

    const finalMime = blob.type || this.mimeType || 'audio/webm';
    this.cleanup();

    return {
      blob,
      mimeType: finalMime,
      durationSec: elapsedSec,
      sizeBytes: blob.size,
      waveformPeaks: recordedPeaks,
    };
  }

  cancel(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.onstop = null;
        this.mediaRecorder.onerror = null;
        this.mediaRecorder.stop();
      } catch {
        // Ignore teardown errors
      }
    }
    this.cleanup();
  }

  private cleanup(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      this.stream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {
        // Ignore close errors
      });
      this.audioCtx = null;
    }
    this.analyser = null;
    this.freqBuffer = null;
    this.mediaRecorder = null;
    this.chunks = [];
    this.peaks = [];
  }
}

function downsamplePeaks(source: number[], maxCount: number): number[] {
  if (source.length <= maxCount) return [...source];
  const step = source.length / maxCount;
  const out: number[] = [];
  for (let i = 0; i < maxCount; i += 1) {
    const start = Math.floor(i * step);
    const end = Math.min(source.length, Math.floor((i + 1) * step));
    let maxVal = 0.06;
    for (let j = start; j < end; j += 1) {
      if (source[j] > maxVal) maxVal = source[j];
    }
    out.push(Number(maxVal.toFixed(3)));
  }
  return out;
}
