import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDownIcon,
  CloseIcon,
  ExpandFrameIcon,
  GlobeIcon,
  MinimizeFrameIcon,
  SparkleFourIcon,
  SparklesIcon,
} from '../../design-system/icons/NotulaIcons';
import { useViewportMode } from '../../hooks/useViewportMode';
import type { TranscriptSegment, TranscriptViewState } from '../../types/notula';

interface SpeechRecognitionPanelProps {
  viewState: TranscriptViewState;
  mode: 'live' | 'saved';
  timerText: string;
  segments: TranscriptSegment[];
  interimText: string;
  activeTimeSec: number;
  language: string;
  identifySpeakers: boolean;
  speechSupported: boolean;
  t: (key: string) => string;
  onChangeState: (next: TranscriptViewState) => void;
  onOpenLanguagePicker: () => void;
  onOpenAskAi: () => void;
  onSeekToSegment?: (timeSec: number) => void;
}

interface VelocitySample {
  y: number;
  t: number;
}

const DISMISS_DISTANCE_PX = 96;
const DISMISS_VELOCITY_PX_PER_MS = 0.48;
const GESTURE_LOCK_PX = 6;

/**
 * Single persistent shared-element Transcript panel supporting:
 *   closed | full | minimized
 *
 * Uses one DOM tree across all three states so live Web Speech text, highlight glow,
 * scroll offset, speaker pill, and language picker morph seamlessly at 60fps with
 * zero remounting and full mid-flight reversibility.
 */
export function SpeechRecognitionPanel({
  viewState,
  mode,
  timerText,
  segments,
  interimText,
  activeTimeSec,
  language,
  identifySpeakers,
  speechSupported,
  t,
  onChangeState,
  onOpenLanguagePicker,
  onOpenAskAi,
  onSeekToSegment,
}: SpeechRecognitionPanelProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeSegRef = useRef<HTMLSpanElement | null>(null);
  const pinnedToBottomRef = useRef(true);

  const pointerIdRef = useRef<number | null>(null);
  const ownerRef = useRef<'none' | 'pending' | 'sheet' | 'scroll'>('none');
  const startYRef = useRef(0);
  const startScrollTopRef = useRef(0);
  const samplesRef = useRef<VelocitySample[]>([]);

  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const viewportMode = useViewportMode();
  const isDesktopOrTablet = viewportMode !== 'mobile';

  const isFull = viewState === 'full';
  const isMinimized = viewState === 'minimized';
  const isClosed = viewState === 'closed';

  useEffect(() => {
    if (!isFull || isDesktopOrTablet) {
      setDragOffset(0);
      setIsDragging(false);
      pointerIdRef.current = null;
      ownerRef.current = 'none';
      samplesRef.current = [];
    }
  }, [isFull, isDesktopOrTablet]);

  // Track whether user is pinned to bottom (auto-scroll pauses when user scrolls up)
  const handleBodyScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    pinnedToBottomRef.current = distanceFromBottom < 38;
  }, []);

  // Auto-scroll smoothly during live streaming ONLY while pinned to bottom
  useEffect(() => {
    if (mode === 'live' && !isClosed && pinnedToBottomRef.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [mode, isClosed, viewState, segments.length, interimText]);

  // Keep active synced segment visible during saved playback
  useEffect(() => {
    if (mode === 'saved' && !isClosed && activeSegRef.current) {
      activeSegRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [mode, isClosed, activeTimeSec]);

  const recordSample = (y: number) => {
    const now = performance.now();
    const list = samplesRef.current;
    list.push({ y, t: now });
    while (list.length > 2 && now - list[0].t > 120) {
      list.shift();
    }
  };

  const computeVelocity = (): number => {
    const list = samplesRef.current;
    if (list.length < 2) return 0;
    const first = list[0];
    const last = list[list.length - 1];
    const dt = last.t - first.t;
    return dt > 0 ? (last.y - first.y) / dt : 0;
  };

  const handleGrabDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isFull || isDesktopOrTablet || event.button !== 0 || event.isPrimary === false) return;
    if (event.target instanceof Element && event.target.closest('button')) return;

    pointerIdRef.current = event.pointerId;
    ownerRef.current = 'sheet';
    startYRef.current = event.clientY;
    samplesRef.current = [{ y: event.clientY, t: performance.now() }];
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore
    }
    setIsDragging(true);
  };

  const handleGrabMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId || ownerRef.current !== 'sheet') return;
    const rawDelta = event.clientY - startYRef.current;
    // Strictly clamp >= 0 so sheet never rises above its resting top edge
    setDragOffset(rawDelta > 0 ? rawDelta : 0);
    recordSample(event.clientY);
  };

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (pointerIdRef.current !== event.pointerId) return;
    const wasSheet = ownerRef.current === 'sheet';
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore
    }

    const rawDelta = event.clientY - startYRef.current;
    const velocity = computeVelocity();

    pointerIdRef.current = null;
    ownerRef.current = 'none';
    samplesRef.current = [];
    setIsDragging(false);

    if (
      wasSheet &&
      !cancelled &&
      rawDelta > 0 &&
      (rawDelta > DISMISS_DISTANCE_PX || (rawDelta > 40 && velocity > DISMISS_VELOCITY_PX_PER_MS))
    ) {
      setDragOffset(0);
      onChangeState('closed');
      return;
    }
    setDragOffset(0);
  };

  // Swipe-to-close from scroll body ONLY on mobile when scroll is at top (scrollTop <= 0)
  const handleBodyPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isFull || isDesktopOrTablet || event.button !== 0 || event.isPrimary === false) return;
    const el = scrollRef.current;
    if (!el) return;

    pointerIdRef.current = event.pointerId;
    ownerRef.current = 'pending';
    startYRef.current = event.clientY;
    startScrollTopRef.current = el.scrollTop;
    samplesRef.current = [{ y: event.clientY, t: performance.now() }];
  };

  const handleBodyPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isFull || pointerIdRef.current !== event.pointerId) return;
    const owner = ownerRef.current;
    if (owner === 'none' || owner === 'scroll') return;

    const el = scrollRef.current;
    const rawDelta = event.clientY - startYRef.current;

    if (owner === 'pending') {
      if (Math.abs(rawDelta) < GESTURE_LOCK_PX) return;
      if (rawDelta > 0 && startScrollTopRef.current <= 0 && (!el || el.scrollTop <= 0)) {
        ownerRef.current = 'sheet';
        startYRef.current = event.clientY;
        samplesRef.current = [{ y: event.clientY, t: performance.now() }];
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore
        }
        setIsDragging(true);
        setDragOffset(0);
      } else {
        ownerRef.current = 'scroll';
      }
      return;
    }

    if (owner === 'sheet') {
      if (event.cancelable) event.preventDefault();
      setDragOffset(rawDelta > 0 ? rawDelta : 0);
      recordSample(event.clientY);
    }
  };

  const hasContent = segments.length > 0 || interimText.trim().length > 0;
  const dragStyle: React.CSSProperties | undefined =
    isFull && isDragging && dragOffset > 0
      ? { transform: `translate3d(0, ${dragOffset}px, 0)`, transition: 'none' }
      : undefined;

  return (
    <div
      className={`tm-overlay state-${viewState}`}
      aria-hidden={isClosed}
      inert={isClosed}
    >
      <div
        className={`tm-card state-${viewState}${isDragging ? ' is-dragging' : ''}`}
        style={dragStyle}
        role="region"
        aria-label={t('aiSpeechTitle')}
      >
        <div
          className={`tm-grab-zone${isDesktopOrTablet ? ' is-static-header' : ''}`}
          onPointerDown={handleGrabDown}
          onPointerMove={handleGrabMove}
          onPointerUp={(event) => finishDrag(event, false)}
          onPointerCancel={(event) => finishDrag(event, true)}
        >
          {!isDesktopOrTablet ? <div className="tm-handle" aria-hidden="true" /> : null}

          <div className="tm-header">
            <div className="tm-header-left">
              <button
                type="button"
                className="tm-sparkle-btn"
                aria-label="Ask AI"
                onClick={onOpenAskAi}
              >
                {isFull ? <SparkleFourIcon size={18} strokeWidth={1.85} /> : <SparklesIcon size={17} />}
              </button>
              <span className="tm-mini-title">{t('aiSpeechTitle')}</span>
            </div>

            <button
              type="button"
              className="tm-lang-pill tm-lang-in-header"
              onClick={onOpenLanguagePicker}
              aria-label={t('iSpoken')}
            >
              <GlobeIcon size={15} strokeWidth={1.8} />
              <span>{language}</span>
              <ChevronDownIcon size={13} strokeWidth={2.1} />
            </button>

            <div className="tm-header-actions">
              <button
                type="button"
                className="tm-mode-btn"
                aria-label={isFull ? 'Minimize transcript' : 'Expand transcript'}
                onClick={() => onChangeState(isFull ? 'minimized' : 'full')}
              >
                {isFull ? (
                  <MinimizeFrameIcon size={18} strokeWidth={1.85} />
                ) : (
                  <ExpandFrameIcon size={15} strokeWidth={1.95} />
                )}
              </button>
              {isDesktopOrTablet && isFull ? (
                <button
                  type="button"
                  className="tm-mode-btn tm-close-btn"
                  aria-label="Close transcript"
                  onClick={() => onChangeState('closed')}
                >
                  <CloseIcon size={16} strokeWidth={2.2} />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="tm-timer-slot" aria-hidden={!isFull}>
          <div className="tm-timer-value">{timerText}</div>
        </div>

        <div
          ref={scrollRef}
          className="tm-body"
          onScroll={handleBodyScroll}
          onPointerDown={handleBodyPointerDown}
          onPointerMove={handleBodyPointerMove}
          onPointerUp={(event) => finishDrag(event, false)}
          onPointerCancel={(event) => finishDrag(event, true)}
        >
          {hasContent ? (
            <div className="transcript-block">
              {identifySpeakers ? (
                <div className="speaker-pill">{segments[0]?.speaker || t('speakerLabel')}</div>
              ) : null}
              <div className="tm-text-flow">
                {segments.map((seg) => {
                  const isActive =
                    mode === 'saved' &&
                    activeTimeSec >= seg.startSec &&
                    activeTimeSec <= Math.max(seg.endSec, seg.startSec + 1.5);
                  return (
                    <span
                      key={seg.id}
                      ref={isActive ? activeSegRef : undefined}
                      className={`transcript-seg${isActive ? ' is-active-seg' : ''}`}
                      onClick={
                        mode === 'saved' && onSeekToSegment
                          ? () => onSeekToSegment(seg.startSec)
                          : undefined
                      }
                    >
                      {seg.text}{' '}
                    </span>
                  );
                })}
                {interimText.trim() ? (
                  <span className="transcript-seg is-interim">{interimText.trim()}</span>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="speech-empty">
              {mode === 'live'
                ? speechSupported
                  ? t('speechPermissionHint')
                  : t('speechUnavailable')
                : t('speechEmptySaved')}
            </div>
          )}
        </div>

        <div className="tm-footer" aria-hidden={!isMinimized}>
          <button
            type="button"
            className="tm-lang-pill tm-lang-in-footer"
            onClick={onOpenLanguagePicker}
            aria-label={t('iSpoken')}
            tabIndex={isMinimized ? 0 : -1}
          >
            <GlobeIcon size={14} strokeWidth={1.8} />
            <span>{language}</span>
            <ChevronDownIcon size={12} strokeWidth={2.1} />
          </button>
        </div>
      </div>
    </div>
  );
}
