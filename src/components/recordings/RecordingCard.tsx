import React, { useCallback, useEffect, useRef } from 'react';
import { PauseIcon, PlayIcon } from '../../design-system/icons/NotulaIcons';
import { formatMMSS } from '../../localization/translations';
import type { RecordingItem } from '../../types/notula';

interface RecordingCardProps {
  item: RecordingItem;
  isPlaying: boolean;
  isActivePlayback: boolean;
  currentTime: number;
  playbackDuration: number;
  isHeldOrigin?: boolean;
  isSelected?: boolean;
  isClone?: boolean;
  onTogglePlay: (item: RecordingItem) => void;
  onOpenRecording?: (item: RecordingItem) => void;
  onRequestContextMenu?: (item: RecordingItem, el: HTMLDivElement) => void;
  registerCardRef?: (id: string, el: HTMLDivElement | null) => void;
}

export const RecordingCard = React.memo(function RecordingCard({
  item,
  isPlaying,
  isActivePlayback,
  currentTime,
  playbackDuration,
  isHeldOrigin = false,
  isSelected = false,
  isClone = false,
  onTogglePlay,
  onOpenRecording,
  onRequestContextMenu,
  registerCardRef,
}: RecordingCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const holdFiredRef = useRef(false);

  const cancelHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    startPosRef.current = null;
  }, []);

  useEffect(() => {
    return () => cancelHold();
  }, [cancelHold]);

  useEffect(() => {
    if (isClone || !registerCardRef) return undefined;
    registerCardRef(item.id, cardRef.current);
    return () => registerCardRef(item.id, null);
  }, [isClone, item.id, registerCardRef]);

  const effectiveDuration = playbackDuration > 0 ? playbackDuration : item.durationSec;
  const progressPct =
    isActivePlayback && effectiveDuration > 0
      ? Math.min(100, (currentTime / effectiveDuration) * 100)
      : 0;

  const durationText = isActivePlayback
    ? formatMMSS(Math.max(0, effectiveDuration - currentTime))
    : item.duration;

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isClone || !onRequestContextMenu) return;
    if (event.button !== 0 || event.isPrimary === false) return;
    if (event.target instanceof Element && event.target.closest('.play-btn')) return;

    holdFiredRef.current = false;
    startPosRef.current = { x: event.clientX, y: event.clientY };
    cancelHold();
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      if (!cardRef.current || !cardRef.current.isConnected) return;
      holdFiredRef.current = true;
      onRequestContextMenu(item, cardRef.current);
    }, 420);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (holdTimerRef.current === null || !startPosRef.current) return;
    if (Math.hypot(event.clientX - startPosRef.current.x, event.clientY - startPosRef.current.y) > 10) {
      cancelHold();
    }
  };

  const handleClick = () => {
    if (isClone) return;
    if (holdFiredRef.current) {
      holdFiredRef.current = false;
      return;
    }
    onOpenRecording?.(item);
  };

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    if (isClone || !onRequestContextMenu) return;
    event.preventDefault();
    cancelHold();
    if (cardRef.current && cardRef.current.isConnected) {
      onRequestContextMenu(item, cardRef.current);
    }
  };

  return (
    <div
      ref={cardRef}
      className={`rec-card${isActivePlayback ? ' playing' : ''}${isSelected ? ' is-selected' : ''}${isHeldOrigin ? ' is-held-origin' : ''}`}
      data-recording-id={item.id}
      role={isClone ? undefined : 'button'}
      tabIndex={isClone ? -1 : 0}
      aria-label={isClone ? undefined : `${item.title}, ${item.date}, ${item.duration}`}
      aria-current={isSelected || undefined}
      aria-hidden={isClone || undefined}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (isClone) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpenRecording?.(item);
        }
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onPointerLeave={cancelHold}
      onContextMenu={handleContextMenu}
    >
      <button
        type="button"
        className={`play-btn${isActivePlayback ? ' playing' : ''}`}
        tabIndex={isClone ? -1 : 0}
        aria-label={`${isPlaying ? 'Pause' : 'Play'} ${item.title}`}
        onClick={(event) => {
          event.stopPropagation();
          if (holdFiredRef.current) {
            holdFiredRef.current = false;
            return;
          }
          onTogglePlay(item);
        }}
      >
        {isPlaying ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
      </button>

      <div className="rec-info">
        <div className="rec-title-row">
          <span className="rec-title">{item.title}</span>
        </div>
        <div className="rec-date">{item.date}</div>
        <div className="rec-progress">
          <div className="rec-progress-bar" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <span className="rec-duration">{durationText}</span>
    </div>
  );
});
