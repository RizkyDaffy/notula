import { useCallback, useEffect, useRef, useState } from 'react';
import { getAudioClip } from '../storage/audioStore';
import type { PlaybackState, RecordingItem } from '../types/notula';

interface UsePlaybackOptions {
  onMissingAudio: () => void;
  onError: () => void;
}

/**
 * Single-session real HTMLAudioElement playback controller backed by IndexedDB blobs.
 * Supports accurate seeking, pause/resume, and object URL lifecycle safety.
 */
export function usePlayback({ onMissingAudio, onError }: UsePlaybackOptions) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [status, setStatus] = useState<PlaybackState>('idle');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const activeIdRef = useRef<string | null>(null);

  const revokeUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    revokeUrl();
    activeIdRef.current = null;
    setActiveId(null);
    setStatus('idle');
    setCurrentTime(0);
    setDuration(0);
  }, [revokeUrl]);

  const ensureAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const audio = new Audio();
    audio.preload = 'metadata';

    audio.addEventListener('timeupdate', () => {
      setCurrentTime(audio.currentTime || 0);
    });
    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    });
    audio.addEventListener('play', () => {
      setStatus('playing');
    });
    audio.addEventListener('pause', () => {
      if (!audio.ended && activeIdRef.current) {
        setStatus('paused');
      }
    });
    audio.addEventListener('ended', () => {
      setStatus('paused');
      setCurrentTime(0);
      if (audio.duration && Number.isFinite(audio.duration)) {
        audio.currentTime = 0;
      }
    });
    audio.addEventListener('error', () => {
      if (!activeIdRef.current) return;
      stop();
      onError();
    });

    audioRef.current = audio;
    return audio;
  }, [onError, stop]);

  const loadOnly = useCallback(
    async (item: RecordingItem): Promise<boolean> => {
      if (activeIdRef.current === item.id && audioRef.current?.src) {
        return true;
      }
      stop();
      if (!item.hasAudio) {
        return false;
      }

      activeIdRef.current = item.id;
      setActiveId(item.id);
      setStatus('loading');
      setDuration(item.durationSec || 0);
      setCurrentTime(0);

      const clip = await getAudioClip(item.id);
      if (activeIdRef.current !== item.id) return false;

      if (!clip || !clip.blob || clip.blob.size === 0) {
        stop();
        return false;
      }

      const audio = ensureAudio();
      const url = URL.createObjectURL(clip.blob);
      objectUrlRef.current = url;
      audio.src = url;
      audio.load();
      setStatus('paused');
      return true;
    },
    [ensureAudio, stop]
  );

  const toggle = useCallback(
    async (item: RecordingItem) => {
      if (activeIdRef.current === item.id && audioRef.current && audioRef.current.src) {
        if (audioRef.current.paused) {
          try {
            await audioRef.current.play();
          } catch {
            stop();
            onError();
          }
        } else {
          audioRef.current.pause();
        }
        return;
      }

      const loaded = await loadOnly(item);
      if (!loaded) {
        onMissingAudio();
        return;
      }

      const audio = audioRef.current;
      if (!audio || activeIdRef.current !== item.id) return;
      try {
        await audio.play();
      } catch {
        if (activeIdRef.current === item.id) {
          stop();
          onError();
        }
      }
    },
    [loadOnly, onError, onMissingAudio, stop]
  );

  const seek = useCallback(
    async (item: RecordingItem, targetSec: number) => {
      const clamped = Math.max(0, targetSec);
      const audio = audioRef.current;
      if (activeIdRef.current === item.id && audio && audio.src) {
        const maxDur =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : item.durationSec || clamped;
        const nextTime = Math.min(maxDur, clamped);
        setCurrentTime(nextTime);
        try {
          audio.currentTime = nextTime;
        } catch {
          // Ignore seek before metadata ready
        }
        return;
      }

      const loaded = await loadOnly(item);
      if (!loaded) {
        onMissingAudio();
        return;
      }
      const nextAudio = audioRef.current;
      if (!nextAudio) return;
      const maxDur =
        Number.isFinite(nextAudio.duration) && nextAudio.duration > 0
          ? nextAudio.duration
          : item.durationSec || clamped;
      const nextTime = Math.min(maxDur, clamped);
      setCurrentTime(nextTime);
      try {
        nextAudio.currentTime = nextTime;
      } catch {
        // Ignore seek before metadata ready
      }
    },
    [loadOnly, onMissingAudio]
  );

  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
      }
      revokeUrl();
    };
  }, [revokeUrl]);

  return {
    activeId,
    status,
    isPlaying: status === 'playing',
    currentTime,
    duration,
    loadOnly,
    toggle,
    seek,
    stop,
  };
}
