import { useCallback, useEffect, useRef } from 'react';
import { FlagIcon } from '../../design-system/icons/NotulaIcons';
import { formatMMSS } from '../../localization/translations';
import type { RecordingMarker } from '../../types/notula';

interface WaveformTimelineProps {
  mode: 'live' | 'saved';
  bars: number[];
  markers: RecordingMarker[];
  currentTimeSec: number;
  totalDurationSec: number;
  theme: 'light' | 'dark';
  markLabel: string;
  markDisabled?: boolean;
  onAddMarker: () => void;
  onScrubStart?: () => void;
  onScrubChange?: (targetSec: number) => void;
  onScrubEnd?: (finalSec: number) => void;
  hideMarkButton?: boolean;
}

const PIXELS_PER_SECOND = 56;
const DEADZONE_PX = 3;

export function WaveformTimeline({
  mode,
  bars,
  markers,
  currentTimeSec,
  totalDurationSec,
  theme,
  markLabel,
  markDisabled = false,
  onAddMarker,
  onScrubStart,
  onScrubChange,
  onScrubEnd,
  hideMarkButton = false,
}: WaveformTimelineProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startTimeRef = useRef(0);
  const lastTargetRef = useRef(0);
  const hasMovedRef = useRef(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cs = getComputedStyle(document.documentElement);
    const cAct = cs.getPropertyValue('--wave-active').trim() || '#7f8b9c';
    const cIdle = cs.getPropertyValue('--wave-idle').trim() || '#d6dae1';
    const cHead = cs.getPropertyValue('--wave-head').trim() || '#cfd4dc';
    const cMarker = cs.getPropertyValue('--marker-dot').trim() || '#111318';
    const cTxt = cs.getPropertyValue('--text-secondary').trim() || '#818794';

    ctx.clearRect(0, 0, width, height);
    const midY = height * 0.48;
    const cx = width * 0.5;
    const step = 5;

    if (mode === 'live') {
      ctx.fillStyle = cIdle;
      for (let rx = cx + step; rx < width; rx += step) {
        ctx.fillRect(rx - 1, midY - 2.5, 2, 5);
      }

      ctx.fillStyle = cAct;
      const maxB = Math.ceil(cx / step);
      for (let i = 0; i < maxB; i += 1) {
        const idx = bars.length - 1 - i;
        if (idx < 0) break;
        const bh = Math.max(5, bars[idx] * (height * 0.56));
        ctx.fillRect(cx - (i + 1) * step - 1, midY - bh / 2, 2, bh);
      }
    } else {
      const dur = Math.max(1, totalDurationSec);
      const count = bars.length;
      if (count > 0) {
        for (let i = 0; i < count; i += 1) {
          const barTime = (i / Math.max(1, count - 1)) * dur;
          const x = cx + (barTime - currentTimeSec) * PIXELS_PER_SECOND;
          if (x < -4 || x > width + 4) continue;
          const bh = Math.max(5, bars[i] * (height * 0.56));
          ctx.fillStyle = barTime <= currentTimeSec ? cAct : cIdle;
          ctx.fillRect(x - 1, midY - bh / 2, 2, bh);
        }
      } else {
        const startX = cx - currentTimeSec * PIXELS_PER_SECOND;
        const endX = cx + (dur - currentTimeSec) * PIXELS_PER_SECOND;
        for (let x = Math.max(0, startX); x <= Math.min(width, endX); x += step) {
          const barTime = currentTimeSec + (x - cx) / PIXELS_PER_SECOND;
          ctx.fillStyle = barTime <= currentTimeSec ? cAct : cIdle;
          ctx.fillRect(x - 1, midY - 2.5, 2, 5);
        }
      }
    }

    // Center playhead line with circular caps
    ctx.strokeStyle = cHead;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, midY - height * 0.35);
    ctx.lineTo(cx, midY + height * 0.35);
    ctx.stroke();
    ctx.fillStyle = cHead;
    ctx.beginPath();
    ctx.arc(cx, midY - height * 0.35, 2.5, 0, Math.PI * 2);
    ctx.arc(cx, midY + height * 0.35, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Marker dots plotted accurately above waveform
    ctx.fillStyle = cMarker;
    for (const marker of markers) {
      const mx = cx + (marker.timeSec - currentTimeSec) * PIXELS_PER_SECOND;
      if (mx < 4 || mx > width - 4) continue;
      ctx.beginPath();
      ctx.arc(mx, midY - height * 0.34, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Time axis labels
    ctx.fillStyle = cTxt;
    ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const minSec = Math.max(0, Math.floor(currentTimeSec - cx / PIXELS_PER_SECOND));
    const maxSec = Math.ceil(currentTimeSec + (width - cx) / PIXELS_PER_SECOND);
    for (let s = minSec; s <= maxSec; s += 1) {
      const lx = cx + (s - currentTimeSec) * PIXELS_PER_SECOND;
      if (lx < 16 || lx > width - 16) continue;
      if (mode === 'live' && s === 0) continue;
      ctx.fillText(formatMMSS(s), lx, midY + height * 0.35 + 18);
    }
  }, [mode, bars, markers, currentTimeSec, totalDurationSec, theme]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [draw]);

  const finishScrub = (event: React.PointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
    if (pointerIdRef.current !== event.pointerId) return;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore
    }
    pointerIdRef.current = null;
    if (!cancelled && hasMovedRef.current) {
      onScrubEnd?.(lastTargetRef.current);
    } else if (hasMovedRef.current) {
      onScrubEnd?.(startTimeRef.current);
    }
    hasMovedRef.current = false;
  };

  return (
    <div className="wave-stage">
      <canvas
        ref={canvasRef}
        className={`wave-canvas${mode === 'saved' ? ' is-scrubbable' : ''}`}
        onPointerDown={(event) => {
          if (mode !== 'saved' || event.button !== 0 || event.isPrimary === false) return;
          pointerIdRef.current = event.pointerId;
          startXRef.current = event.clientX;
          startTimeRef.current = currentTimeSec;
          lastTargetRef.current = currentTimeSec;
          hasMovedRef.current = false;
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // Ignore
          }
        }}
        onPointerMove={(event) => {
          if (mode !== 'saved' || pointerIdRef.current !== event.pointerId) return;
          const dx = event.clientX - startXRef.current;
          if (!hasMovedRef.current) {
            if (Math.abs(dx) < DEADZONE_PX) return;
            hasMovedRef.current = true;
            onScrubStart?.();
          }
          // Natural tape-drag: drag left moves forward in time, drag right rewinds.
          // Strictly anchored to pointerdown position so sensitivity never compounds.
          const deltaSec = -dx / PIXELS_PER_SECOND;
          const next = Math.max(0, Math.min(totalDurationSec, startTimeRef.current + deltaSec));
          lastTargetRef.current = next;
          onScrubChange?.(next);
        }}
        onPointerUp={(event) => finishScrub(event, false)}
        onPointerCancel={(event) => finishScrub(event, true)}
      />
      {!hideMarkButton ? (
        <div className="mark-pill-wrap">
          <button
            type="button"
            className="btn-mark"
            disabled={markDisabled}
            onClick={onAddMarker}
          >
            <FlagIcon size={14} />
            <span>{markLabel}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
