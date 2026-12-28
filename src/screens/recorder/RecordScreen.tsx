import { useCallback, useEffect, useRef, useState } from 'react';
import { NavHeader, CircleButton } from '../../components/ui/NavHeader';
import { WaveformTimeline } from '../../components/recorder/WaveformTimeline';
import { SpeechRecognitionPanel } from '../../components/recorder/SpeechRecognitionPanel';
import { AskAiSheet } from '../../components/recorder/AskAiSheet';
import {
  AskAiChatIcon,
  FlagIcon,
  MoreHorizontalIcon,
  PauseIcon,
  PlayIcon,
  TranscriptEditIcon,
} from '../../design-system/icons/NotulaIcons';
import { formatHHMMSS, formatMMSS, formatTimer } from '../../localization/translations';
import { AudioRecorderSession, type RecordedAudioResult } from '../../services/audioRecorder';
import {
  isSpeechRecognitionSupported,
  LiveSpeechSession,
} from '../../services/speechRecognition';
import type {
  AudioFormat,
  AudioQuality,
  RecordScreenMode,
  RecorderState,
  RecordingItem,
  RecordingMarker,
  TranscriptSegment,
  TranscriptViewState,
} from '../../types/notula';

interface RecordScreenProps {
  screenId?: string;
  className: string;
  isActive: boolean;
  isHidden?: boolean;
  isSplitLayout?: boolean;
  mode: RecordScreenMode;
  savedRecording: RecordingItem | null;
  liveTitleOverride: string | null;
  format: AudioFormat;
  quality: AudioQuality;
  spokenLanguage: string;
  identifySpeakers: boolean;
  consentReminder: boolean;
  theme: 'light' | 'dark';
  isPlaybackPlaying: boolean;
  playbackTimeSec: number;
  playbackDurationSec: number;
  t: (key: string, params?: Record<string, string | number>) => string;
  onConsentNotice: () => void;
  onMarkerAdded: (timeLabel: string) => void;
  onNotice: (message: string) => void;
  onCancel: () => void;
  onRequestDiscard: () => void;
  onSaveRecording: (
    result: RecordedAudioResult,
    transcript: TranscriptSegment[],
    markers: RecordingMarker[],
    language: string,
    titleOverride: string | null
  ) => Promise<void>;
  onAddSavedMarker: (recordingId: string, marker: RecordingMarker) => void;
  onToggleSavedPlay: (item: RecordingItem) => void;
  onSeekSaved: (item: RecordingItem, targetSec: number) => void;
  onOpenMore: (liveMarkers: RecordingMarker[]) => void;
  onOpenLanguagePicker: () => void;
  onLiveMarkersSync?: (markers: RecordingMarker[]) => void;
  onAskAiOpenChange?: (open: boolean) => void;
  closeAskAiSignal?: number;
  discardSignal: number;
}

export function RecordScreen({
  screenId = 'screen-record',
  className,
  isActive,
  isHidden = false,
  isSplitLayout = false,
  mode,
  savedRecording,
  liveTitleOverride,
  format,
  quality,
  spokenLanguage,
  identifySpeakers,
  consentReminder,
  theme,
  isPlaybackPlaying,
  playbackTimeSec,
  playbackDurationSec,
  t,
  onConsentNotice,
  onMarkerAdded,
  onNotice,
  onCancel,
  onRequestDiscard,
  onSaveRecording,
  onAddSavedMarker,
  onToggleSavedPlay,
  onSeekSaved,
  onOpenMore,
  onOpenLanguagePicker,
  onLiveMarkersSync,
  onAskAiOpenChange,
  closeAskAiSignal = 0,
  discardSignal,
}: RecordScreenProps) {
  const [recState, setRecState] = useState<RecorderState>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [liveBars, setLiveBars] = useState<number[]>([]);
  const [liveMarkers, setLiveMarkers] = useState<RecordingMarker[]>([]);
  const [liveSegments, setLiveSegments] = useState<TranscriptSegment[]>([]);
  const [interimText, setInterimText] = useState('');
  const [transcriptState, setTranscriptState] = useState<TranscriptViewState>('closed');
  const [askAiOpen, setAskAiOpen] = useState(false);
  const [scrubTimeSec, setScrubTimeSec] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const sessionRef = useRef<AudioRecorderSession | null>(null);
  const speechRef = useRef<LiveSpeechSession | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const lastBarAtRef = useRef(0);
  const barsAccRef = useRef<number[]>([]);
  const activeGuardRef = useRef(false);
  const stopInFlightRef = useRef(false);
  const segmentsRef = useRef<TranscriptSegment[]>([]);
  const markersRef = useRef<RecordingMarker[]>([]);
  const titleOverrideRef = useRef<string | null>(null);
  const formatRef = useRef<AudioFormat>(format);
  const qualityRef = useRef<AudioQuality>(quality);
  const spokenLanguageRef = useRef<string>(spokenLanguage);
  const consentReminderRef = useRef<boolean>(consentReminder);
  const tRef = useRef(t);
  const onConsentNoticeRef = useRef(onConsentNotice);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const scrubberPointerIdRef = useRef<number | null>(null);
  const scrubberStartXRef = useRef(0);
  const scrubberStartTimeRef = useRef(0);
  const scrubberLastTargetRef = useRef(0);
  const scrubberMovedRef = useRef(false);

  segmentsRef.current = liveSegments;
  markersRef.current = liveMarkers;
  titleOverrideRef.current = liveTitleOverride;
  formatRef.current = format;
  qualityRef.current = quality;
  spokenLanguageRef.current = spokenLanguage;
  consentReminderRef.current = consentReminder;
  tRef.current = t;
  onConsentNoticeRef.current = onConsentNotice;

  const speechSupported = isSpeechRecognitionSupported();

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const teardownLive = useCallback(() => {
    stopLoop();
    if (speechRef.current) {
      speechRef.current.stop();
      speechRef.current = null;
    }
    if (sessionRef.current) {
      sessionRef.current.cancel();
      sessionRef.current = null;
    }
  }, [stopLoop]);

  const beginCapture = useCallback(async () => {
    teardownLive();
    barsAccRef.current = [];
    setLiveBars([]);
    setLiveMarkers([]);
    setLiveSegments([]);
    setInterimText('');
    setElapsedMs(0);
    setRecState('requesting');
    stopInFlightRef.current = false;

    const session = new AudioRecorderSession();
    sessionRef.current = session;

    try {
      await session.start(formatRef.current, qualityRef.current);
      if (!activeGuardRef.current || sessionRef.current !== session) {
        session.cancel();
        return;
      }

      if (consentReminderRef.current) {
        onConsentNoticeRef.current();
      }

      startTimeRef.current = performance.now();
      lastBarAtRef.current = 0;
      setRecState('recording');

      // Start real browser Web Speech streaming if supported
      const speech = new LiveSpeechSession();
      speechRef.current = speech;
      speech.start(spokenLanguageRef.current, {
        onFinal: (text) => {
          const nowSec = Math.max(0, (performance.now() - startTimeRef.current) / 1000);
          setLiveSegments((prev) => {
            const prevEnd = prev.length > 0 ? prev[prev.length - 1].endSec : 0;
            const nextSeg: TranscriptSegment = {
              id: `seg-${Date.now()}-${prev.length}`,
              speaker: tRef.current('speakerLabel'),
              text,
              startSec: prevEnd,
              endSec: Math.max(prevEnd + 0.5, nowSec),
              isFinal: true,
            };
            return [...prev, nextSeg];
          });
        },
        onInterim: (text) => {
          setInterimText(text);
        },
      });

      const tick = (now: number) => {
        if (!activeGuardRef.current || !sessionRef.current) return;
        const ms = performance.now() - startTimeRef.current;
        setElapsedMs(ms);
        if (now - lastBarAtRef.current >= 85) {
          lastBarAtRef.current = now;
          const amp = sessionRef.current.sampleAmplitude();
          barsAccRef.current.push(amp);
          if (barsAccRef.current.length > 260) {
            barsAccRef.current.shift();
          }
          setLiveBars([...barsAccRef.current]);
        }
        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    } catch (err) {
      if (!activeGuardRef.current) return;
      sessionRef.current = null;
      if (
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
      ) {
        setRecState('denied');
      } else if (
        err instanceof DOMException &&
        (err.name === 'NotSupportedError' || err.name === 'NotFoundError')
      ) {
        setRecState('unsupported');
      } else {
        setRecState('error');
      }
    }
  }, [teardownLive]);

  // Update live speech recognition language WITHOUT restarting audio recording
  useEffect(() => {
    if (isActive && mode === 'live' && recState === 'recording' && speechRef.current) {
      speechRef.current.setLanguage(spokenLanguage);
    }
  }, [isActive, mode, recState, spokenLanguage]);

  // Sync live markers upward when changed so Opsi Lainnya always shows latest Penanda
  useEffect(() => {
    onLiveMarkersSync?.(liveMarkers);
  }, [liveMarkers, onLiveMarkersSync]);

  // Default transcript state on split layout for saved recordings opens directly in column 3
  // without restarting or touching live capture state.
  useEffect(() => {
    onAskAiOpenChange?.(askAiOpen);
  }, [askAiOpen, onAskAiOpenChange]);

  useEffect(() => {
    if (closeAskAiSignal > 0 && askAiOpen) {
      setAskAiOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeAskAiSignal]);

  // Enter/exit lifecycle — changing transcriptState, askAiOpen, isHidden, or isSplitLayout NEVER restarts capture!
  useEffect(() => {
    activeGuardRef.current = isActive;
    setScrubTimeSec(null);
    setIsScrubbing(false);
    scrubberPointerIdRef.current = null;
    scrubberMovedRef.current = false;

    if (isActive && mode === 'live') {
      setTranscriptState('closed');
      setAskAiOpen(false);
      void beginCapture();
    } else if (isActive && mode === 'saved') {
      teardownLive();
      setRecState('idle');
      setTranscriptState(isSplitLayout ? 'full' : 'closed');
      setAskAiOpen(false);
    } else {
      teardownLive();
      setRecState('idle');
      setElapsedMs(0);
      setLiveBars([]);
      setLiveMarkers([]);
      setLiveSegments([]);
      setInterimText('');
      setTranscriptState('closed');
      setAskAiOpen(false);
    }
    return () => {
      activeGuardRef.current = false;
      teardownLive();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, mode, savedRecording?.id, beginCapture, teardownLive]);

  useEffect(() => {
    if (discardSignal > 0 && isActive && mode === 'live') {
      teardownLive();
      onCancel();
    }
  }, [discardSignal, isActive, mode, onCancel, teardownLive]);

  const handleBack = () => {
    if (askAiOpen) {
      setAskAiOpen(false);
      return;
    }
    if (mode === 'live' && recState === 'recording') {
      onRequestDiscard();
      return;
    }
    teardownLive();
    onCancel();
  };

  const handleStopAndSave = async () => {
    if (mode !== 'live' || recState !== 'recording' || !sessionRef.current || stopInFlightRef.current) {
      return;
    }
    stopInFlightRef.current = true;
    setRecState('stopping');
    stopLoop();

    if (speechRef.current) {
      speechRef.current.stop();
      speechRef.current = null;
    }

    const session = sessionRef.current;
    sessionRef.current = null;
    try {
      const result = await session.stop();
      const finalTranscript = [...segmentsRef.current];
      if (interimText.trim()) {
        finalTranscript.push({
          id: `seg-final-${Date.now()}`,
          speaker: t('speakerLabel'),
          text: interimText.trim(),
          startSec: finalTranscript.length > 0 ? finalTranscript[finalTranscript.length - 1].endSec : 0,
          endSec: result.durationSec,
          isFinal: true,
        });
      }
      await onSaveRecording(
        result,
        finalTranscript,
        markersRef.current,
        spokenLanguage,
        titleOverrideRef.current
      );
    } catch {
      stopInFlightRef.current = false;
      setRecState('error');
    }
  };

  const handleAddMarker = () => {
    if (mode === 'live') {
      if (recState !== 'recording') return;
      const timeSec = elapsedMs / 1000;
      const marker: RecordingMarker = {
        id: `mk-${Date.now()}`,
        timeSec,
        label: `Marker ${liveMarkers.length + 1}`,
      };
      setLiveMarkers((prev) => [...prev, marker]);
      onMarkerAdded(formatMMSS(timeSec));
    } else if (savedRecording) {
      const timeSec = scrubTimeSec ?? playbackTimeSec;
      const marker: RecordingMarker = {
        id: `mk-${Date.now()}`,
        timeSec,
        label: `Marker ${(savedRecording.markers?.length ?? 0) + 1}`,
      };
      onAddSavedMarker(savedRecording.id, marker);
      onMarkerAdded(formatMMSS(timeSec));
    }
  };

  const handleToggleTranscript = () => {
    setAskAiOpen(false);
    setTranscriptState((prev) => (prev === 'closed' ? 'full' : 'closed'));
  };

  const handleOpenAskAi = () => {
    setAskAiOpen(true);
  };

  const getActiveStream = useCallback(() => {
    return sessionRef.current?.getStream() ?? null;
  }, []);

  const effectiveTotalSec =
    mode === 'saved'
      ? Math.max(1, playbackDurationSec > 0 ? playbackDurationSec : savedRecording?.durationSec ?? 1)
      : Math.max(1, Math.ceil(elapsedMs / 1000));

  const savedDisplaySec = scrubTimeSec ?? playbackTimeSec;
  const currentSec = mode === 'saved' ? savedDisplaySec : elapsedMs / 1000;
  const progressPct =
    mode === 'saved'
      ? Math.min(100, (savedDisplaySec / effectiveTotalSec) * 100)
      : Math.min(100, Math.max(4, (currentSec / Math.max(20, effectiveTotalSec + 6)) * 100));

  const commitScrub = (finalSec: number) => {
    setIsScrubbing(false);
    setScrubTimeSec(null);
    if (savedRecording) {
      onSeekSaved(savedRecording, finalSec);
    }
  };

  const finishScrubberDrag = (event: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (scrubberPointerIdRef.current !== event.pointerId) return;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore
    }
    const targetSec = cancelled
      ? scrubberStartTimeRef.current
      : scrubberLastTargetRef.current;
    scrubberPointerIdRef.current = null;
    scrubberMovedRef.current = false;
    commitScrub(targetSec);
  };

  const pageTitle =
    mode === 'live'
      ? liveTitleOverride || t('liveRecording')
      : savedRecording?.title ?? t('liveRecording');

  const qualityLabel =
    quality === 'High' ? t('vHigh') : quality === 'Lossless' ? t('vLoss') : t('vStd');

  const hintText =
    mode === 'live'
      ? recState === 'recording'
        ? t('micLive')
        : recState === 'requesting'
          ? t('micRequesting')
          : ''
      : savedRecording?.hasAudio
        ? t('savedLocally')
        : t('noAudioFile');

  const displayedBars = mode === 'live' ? liveBars : savedRecording?.waveformPeaks ?? [];
  const displayedMarkers = mode === 'live' ? liveMarkers : savedRecording?.markers ?? [];
  const displayedSegments = mode === 'live' ? liveSegments : savedRecording?.transcript ?? [];
  const displayedLang =
    mode === 'saved' && savedRecording?.transcriptLanguage
      ? savedRecording.transcriptLanguage
      : spokenLanguage === 'Auto-detect'
        ? t('vAuto')
        : spokenLanguage;
  const formattedTimer = formatTimer(mode === 'saved' ? savedDisplaySec * 1000 : elapsedMs);
  const markDisabled = mode === 'live' ? recState !== 'recording' : !savedRecording;
  const isTranscriptOpen = transcriptState !== 'closed';
  const recordingKey = mode === 'live' ? 'live-draft' : savedRecording?.id ?? 'live-draft';

  return (
    <section
      className={`screen ${className}${isHidden ? ' is-hidden-pane' : ''}${isSplitLayout ? ' is-split-detail' : ''}`}
      id={screenId}
      aria-label={pageTitle}
      aria-hidden={isHidden || undefined}
    >
      <NavHeader
        title={pageTitle}
        onBack={handleBack}
        backLabel={t('cancel')}
        hideBack={isSplitLayout && mode === 'saved'}
        trailing={
          <CircleButton onClick={() => onOpenMore(liveMarkers)} aria-label={t('moreActions')}>
            <MoreHorizontalIcon size={20} />
          </CircleButton>
        }
      />

      {/* Body shell: houses timer + waveform + morphing Transcript + Ask AI sheet (above header stays accessible) */}
      <div className="rec-body-shell">
        <div className="rec-content-above-mark">
          <div className="rec-timer-wrap">
            <div className="rec-timer">{formattedTimer}</div>
            <div className="rec-quality">{qualityLabel}</div>
            <div className="rec-hint">{hintText}</div>
          </div>

          <div className="rec-middle-stage">
            {mode === 'live' &&
            (recState === 'denied' || recState === 'unsupported' || recState === 'error') ? (
              <div style={{ padding: '0 24px' }}>
                <div className="rec-status-card" role="alert">
                  <div className="rec-status-title">
                    {recState === 'denied'
                      ? t('micDeniedTitle')
                      : recState === 'unsupported'
                        ? t('micUnsupportedTitle')
                        : t('micErrorTitle')}
                  </div>
                  <div className="rec-status-desc">
                    {recState === 'denied'
                      ? t('micDeniedDesc')
                      : recState === 'unsupported'
                        ? t('micUnsupportedDesc')
                        : t('micErrorDesc')}
                  </div>
                  <button type="button" className="btn-primary" onClick={() => void beginCapture()}>
                    {t('retry')}
                  </button>
                  <button type="button" className="btn-secondary" onClick={handleBack}>
                    {t('cancel')}
                  </button>
                </div>
              </div>
            ) : (
              <WaveformTimeline
                mode={mode}
                bars={displayedBars}
                markers={displayedMarkers}
                currentTimeSec={currentSec}
                totalDurationSec={effectiveTotalSec}
                theme={theme}
                markLabel={t('mark')}
                markDisabled={markDisabled}
                onAddMarker={handleAddMarker}
                hideMarkButton
                onScrubStart={() => {
                  setIsScrubbing(true);
                  setScrubTimeSec(savedDisplaySec);
                }}
                onScrubChange={(targetSec) => {
                  setScrubTimeSec(targetSec);
                }}
                onScrubEnd={(finalSec) => {
                  commitScrub(finalSec);
                }}
              />
            )}
          </div>

          {/* Single persistent shared-element morphing Transcript panel (closed | full | minimized) */}
          <SpeechRecognitionPanel
            viewState={transcriptState}
            mode={mode}
            timerText={formattedTimer}
            segments={displayedSegments}
            interimText={mode === 'live' ? interimText : ''}
            activeTimeSec={currentSec}
            language={displayedLang}
            identifySpeakers={identifySpeakers}
            speechSupported={speechSupported}
            t={t}
            onChangeState={setTranscriptState}
            onOpenLanguagePicker={onOpenLanguagePicker}
            onOpenAskAi={handleOpenAskAi}
            onSeekToSegment={
              mode === 'saved' && savedRecording
                ? (sec) => onSeekSaved(savedRecording, sec)
                : undefined
            }
          />
        </div>

        {/* Persistent Mark pill — NEVER remounts across closed / full / minimized */}
        <div className="mark-pill-wrap">
          <button
            type="button"
            className="btn-mark"
            disabled={markDisabled}
            onClick={handleAddMarker}
          >
            <FlagIcon size={14} />
            <span>{t('mark')}</span>
          </button>
        </div>

        {/* Persistent timeline scrubber */}
        <div className="scrubber-wrap">
          <div
            ref={scrubberRef}
            className={`scrubber-track-hit${mode === 'live' ? ' is-disabled' : ''}${isScrubbing ? ' is-scrubbing' : ''}`}
            role={mode === 'saved' ? 'slider' : undefined}
            aria-label={mode === 'saved' ? 'Playback timeline' : undefined}
            aria-valuemin={mode === 'saved' ? 0 : undefined}
            aria-valuemax={mode === 'saved' ? Math.round(effectiveTotalSec) : undefined}
            aria-valuenow={mode === 'saved' ? Math.round(savedDisplaySec) : undefined}
            onPointerDown={(event) => {
              if (mode !== 'saved' || !savedRecording || !scrubberRef.current) return;
              if (event.button !== 0 || event.isPrimary === false) return;
              const rect = scrubberRef.current.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
              const tapTime = ratio * effectiveTotalSec;
              scrubberPointerIdRef.current = event.pointerId;
              scrubberStartXRef.current = event.clientX;
              scrubberStartTimeRef.current = savedDisplaySec;
              scrubberLastTargetRef.current = tapTime;
              scrubberMovedRef.current = false;
              setIsScrubbing(true);
              setScrubTimeSec(tapTime);
              try {
                event.currentTarget.setPointerCapture(event.pointerId);
              } catch {
                // Ignore
              }
            }}
            onPointerMove={(event) => {
              if (mode !== 'saved' || scrubberPointerIdRef.current !== event.pointerId || !scrubberRef.current) {
                return;
              }
              const rect = scrubberRef.current.getBoundingClientRect();
              const dx = event.clientX - scrubberStartXRef.current;
              if (!scrubberMovedRef.current && Math.abs(dx) < 3) return;
              scrubberMovedRef.current = true;
              const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
              const nextSec = ratio * effectiveTotalSec;
              scrubberLastTargetRef.current = nextSec;
              setScrubTimeSec(nextSec);
            }}
            onPointerUp={(event) => finishScrubberDrag(event, false)}
            onPointerCancel={(event) => finishScrubberDrag(event, true)}
          >
            <div className="scrubber-track">
              <div className="scrubber-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
          <div className="scrubber-labels">
            <span>{formatHHMMSS(currentSec)}</span>
            <span>{formatHHMMSS(mode === 'saved' ? effectiveTotalSec : Math.max(0, Math.ceil(elapsedMs / 1000)))}</span>
          </div>
        </div>

        {/* Bottom 3-button dock — Gambar 1 (1:1) */}
        <div className="rec-bottom-dock">
          <button
            type="button"
            className={`rec-side-btn${isTranscriptOpen ? ' is-active' : ''}`}
            aria-label={t('aiSpeechTitle')}
            aria-pressed={isTranscriptOpen}
            onClick={handleToggleTranscript}
          >
            <TranscriptEditIcon size={21} strokeWidth={1.85} />
          </button>

          {mode === 'live' ? (
            <button
              type="button"
              className="fab-ring"
              aria-label="Stop recording"
              disabled={recState !== 'recording'}
              onClick={() => void handleStopAndSave()}
            >
              <span className="fab-inner-stop" />
            </button>
          ) : (
            <button
              type="button"
              className="fab-ring"
              aria-label={isPlaybackPlaying ? 'Pause' : 'Play'}
              disabled={!savedRecording}
              onClick={() => {
                if (savedRecording) onToggleSavedPlay(savedRecording);
              }}
            >
              <span className="fab-inner-play">
                {isPlaybackPlaying ? <PauseIcon size={24} /> : <PlayIcon size={24} />}
              </span>
            </button>
          )}

          <button
            type="button"
            className={`rec-side-btn${askAiOpen ? ' is-active' : ''}`}
            aria-label="Ask AI"
            aria-pressed={askAiOpen}
            onClick={handleOpenAskAi}
          >
            <AskAiChatIcon size={21} strokeWidth={1.85} />
          </button>
        </div>

        {/* Full Ask AI sheet covering everything below NavHeader including the bottom dock (Gambar 4) */}
        <AskAiSheet
          open={askAiOpen}
          recordingKey={recordingKey}
          recordingTitle={pageTitle}
          transcriptSegments={displayedSegments}
          interimText={mode === 'live' ? interimText : ''}
          language={displayedLang}
          getActiveStream={getActiveStream}
          onClose={() => setAskAiOpen(false)}
          onNotice={onNotice}
        />
      </div>
    </section>
  );
}
