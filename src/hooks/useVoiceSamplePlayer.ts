import { useCallback, useEffect, useRef, useState } from 'react';
import { getVoiceSampleClip } from '../storage/audioStore';
import type { VoiceProfile } from '../types/notula';

export interface VoiceSamplePlayerController {
  activeId: string | null;
  isPlaying: boolean;
  loadingId: string | null;
  errorId: string | null;
  currentTime: number;
  duration: number;
  toggle: (profile: VoiceProfile) => Promise<void>;
  seek: (profile: VoiceProfile, timeSec: number) => Promise<void>;
  stop: () => void;
}

/**
 * Single-session audio player dedicated to Voice Profile sample clips stored in IndexedDB (`voice_samples`).
 * Guarantees only one voice sample plays at a time and cleans up object URLs on stop/unmount.
 */
export function useVoiceSamplePlayer(): VoiceSamplePlayerController {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const loadedSampleIdRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    requestSeqRef.current += 1;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    revokeObjectUrl();
    activeIdRef.current = null;
    loadedSampleIdRef.current = null;
    setActiveId(null);
    setIsPlaying(false);
    setLoadingId(null);
    setCurrentTime(0);
    setDuration(0);
  }, [revokeObjectUrl]);

  const ensureAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const audio = new Audio();
    audio.preload = 'metadata';

    audio.addEventListener('timeupdate', () => {
      if (activeIdRef.current) {
        setCurrentTime(audio.currentTime || 0);
      }
    });

    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    });

    audio.addEventListener('durationchange', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    });

    audio.addEventListener('pause', () => {
      setIsPlaying(false);
    });

    audio.addEventListener('play', () => {
      setIsPlaying(true);
    });

    audio.addEventListener('ended', () => {
      setIsPlaying(false);
      setCurrentTime(0);
    });

    audio.addEventListener('error', () => {
      const failedId = activeIdRef.current;
      setIsPlaying(false);
      setLoadingId(null);
      if (failedId) {
        setErrorId(failedId);
      }
    });

    audioRef.current = audio;
    return audio;
  }, []);

  const loadSample = useCallback(
    async (profile: VoiceProfile, seq: number): Promise<HTMLAudioElement | null> => {
      if (!profile.sampleAudioId) {
        setErrorId(profile.id);
        setLoadingId(null);
        return null;
      }

      setLoadingId(profile.id);
      setErrorId((prev) => (prev === profile.id ? null : prev));

      const clip = await getVoiceSampleClip(profile.sampleAudioId);
      if (seq !== requestSeqRef.current) return null;

      if (!clip || !clip.blob || clip.blob.size === 0) {
        setLoadingId(null);
        setErrorId(profile.id);
        return null;
      }

      const audio = ensureAudio();
      audio.pause();
      revokeObjectUrl();

      const url = URL.createObjectURL(clip.blob);
      objectUrlRef.current = url;
      activeIdRef.current = profile.id;
      loadedSampleIdRef.current = profile.sampleAudioId;

      setActiveId(profile.id);
      setCurrentTime(0);
      setDuration(Math.max(1, profile.sampleDurationSec || 1));

      audio.src = url;
      audio.load();
      setLoadingId(null);
      return audio;
    },
    [ensureAudio, revokeObjectUrl]
  );

  const toggle = useCallback(
    async (profile: VoiceProfile) => {
      if (activeIdRef.current === profile.id && loadedSampleIdRef.current === profile.sampleAudioId) {
        const audio = ensureAudio();
        if (!audio.paused) {
          audio.pause();
          return;
        }
        try {
          setErrorId((prev) => (prev === profile.id ? null : prev));
          await audio.play();
        } catch {
          setIsPlaying(false);
          setErrorId(profile.id);
        }
        return;
      }

      const seq = ++requestSeqRef.current;
      const audio = await loadSample(profile, seq);
      if (!audio || seq !== requestSeqRef.current) return;

      try {
        await audio.play();
      } catch {
        if (seq === requestSeqRef.current) {
          setIsPlaying(false);
          setErrorId(profile.id);
        }
      }
    },
    [ensureAudio, loadSample]
  );

  const seek = useCallback(
    async (profile: VoiceProfile, timeSec: number) => {
      const targetMax = Math.max(0.1, duration || profile.sampleDurationSec || 1);
      const clamped = Math.max(0, Math.min(timeSec, targetMax));

      if (activeIdRef.current !== profile.id || loadedSampleIdRef.current !== profile.sampleAudioId) {
        const seq = ++requestSeqRef.current;
        const audio = await loadSample(profile, seq);
        if (!audio || seq !== requestSeqRef.current) return;
        audio.currentTime = clamped;
        setCurrentTime(clamped);
        return;
      }

      const audio = ensureAudio();
      const safeDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : targetMax;
      const safeTime = Math.max(0, Math.min(clamped, safeDur));
      audio.currentTime = safeTime;
      setCurrentTime(safeTime);
    },
    [duration, ensureAudio, loadSample]
  );

  useEffect(() => {
    return () => {
      requestSeqRef.current += 1;
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      revokeObjectUrl();
    };
  }, [revokeObjectUrl]);

  return {
    activeId,
    isPlaying,
    loadingId,
    errorId,
    currentTime,
    duration,
    toggle,
    seek,
    stop,
  };
}
