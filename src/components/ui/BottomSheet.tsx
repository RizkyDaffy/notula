import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CloseIcon } from '../../design-system/icons/NotulaIcons';
import { CircleButton } from './NavHeader';
import { useViewportMode } from '../../hooks/useViewportMode';

interface BottomSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  headerAlign?: 'center' | 'left';
  footerBorderless?: boolean;
  onClose: () => void;
  showCloseButton?: boolean;
  closeLabel?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

interface VelocitySample {
  y: number;
  t: number;
}

const DISMISS_DISTANCE_PX = 96;
const DISMISS_VELOCITY_PX_PER_MS = 0.48;
const GESTURE_LOCK_THRESHOLD_PX = 6;

export function BottomSheet({
  open,
  title,
  subtitle,
  headerAlign = 'center',
  footerBorderless = false,
  onClose,
  showCloseButton = false,
  closeLabel = 'Close',
  footer,
  children,
}: BottomSheetProps) {
  const viewportMode = useViewportMode();
  const isDesktopOrTablet = viewportMode !== 'mobile';

  const panelRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const pointerIdRef = useRef<number | null>(null);
  const gestureOwnerRef = useRef<'none' | 'pending' | 'sheet' | 'scroll'>('none');
  const startYRef = useRef(0);
  const startScrollTopRef = useRef(0);
  const samplesRef = useRef<VelocitySample[]>([]);

  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Reset all gesture state cleanly whenever modal visibility or viewport mode changes
  useEffect(() => {
    setDragOffset(0);
    setIsDragging(false);
    pointerIdRef.current = null;
    gestureOwnerRef.current = 'none';
    samplesRef.current = [];

    if (!open && panelRef.current && panelRef.current.contains(document.activeElement)) {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    }
  }, [open, isDesktopOrTablet]);

  const recordSample = (y: number) => {
    const now = performance.now();
    const list = samplesRef.current;
    list.push({ y, t: now });
    // Retain only the last ~120ms for accurate release velocity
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
    if (dt <= 0) return 0;
    return (last.y - first.y) / dt;
  };

  const handleGrabPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!open || isDesktopOrTablet) return;
      if (event.button !== 0 || event.isPrimary === false) return;
      if (event.target instanceof Element && event.target.closest('button')) return;

      pointerIdRef.current = event.pointerId;
      gestureOwnerRef.current = 'sheet';
      startYRef.current = event.clientY;
      samplesRef.current = [{ y: event.clientY, t: performance.now() }];
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture failures on synthetic pointers
      }
      setIsDragging(true);
    },
    [open, isDesktopOrTablet]
  );

  const handleGrabPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId || gestureOwnerRef.current !== 'sheet') return;
    const rawDelta = event.clientY - startYRef.current;
    // Strictly clamp at 0 so the sheet NEVER moves above its resting position
    const nextOffset = rawDelta > 0 ? rawDelta : 0;
    recordSample(event.clientY);
    setDragOffset(nextOffset);
  }, []);

  const finishDrag = useCallback(
    (event: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
      if (pointerIdRef.current !== event.pointerId) return;
      const wasSheetOwner = gestureOwnerRef.current === 'sheet';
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
      gestureOwnerRef.current = 'none';
      samplesRef.current = [];
      setIsDragging(false);

      if (
        wasSheetOwner &&
        !cancelled &&
        rawDelta > 0 &&
        (rawDelta > DISMISS_DISTANCE_PX || (rawDelta > 36 && velocity > DISMISS_VELOCITY_PX_PER_MS))
      ) {
        setDragOffset(0);
        onClose();
        return;
      }

      setDragOffset(0);
    },
    [onClose]
  );

  // Coordinate scrolling inside .sheet-scroll with downward swipe-to-dismiss cleanly
  const handleScrollPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!open || isDesktopOrTablet) return;
      if (event.button !== 0 || event.isPrimary === false) return;
      if (event.target instanceof Element && event.target.closest('button, input, textarea, select')) {
        return;
      }
      const el = scrollRef.current;
      if (!el) return;

      pointerIdRef.current = event.pointerId;
      gestureOwnerRef.current = 'pending';
      startYRef.current = event.clientY;
      startScrollTopRef.current = el.scrollTop;
      samplesRef.current = [{ y: event.clientY, t: performance.now() }];
    },
    [open, isDesktopOrTablet]
  );

  const handleScrollPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;
    const owner = gestureOwnerRef.current;
    if (owner === 'none' || owner === 'scroll') return;

    const el = scrollRef.current;
    const rawDelta = event.clientY - startYRef.current;

    if (owner === 'pending') {
      if (Math.abs(rawDelta) < GESTURE_LOCK_THRESHOLD_PX) return;

      // Only hand off to sheet dismissal if scrolled all the way to the top AND dragging downward
      if (rawDelta > 0 && startScrollTopRef.current <= 0 && (!el || el.scrollTop <= 0)) {
        gestureOwnerRef.current = 'sheet';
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
        // Internal content scrolling owns the gesture completely; sheet stays pinned at 0
        gestureOwnerRef.current = 'scroll';
      }
      return;
    }

    if (owner === 'sheet') {
      // Strictly prevent upward overshooting above resting position
      const nextOffset = rawDelta > 0 ? rawDelta : 0;
      if (rawDelta <= 0 && el && el.scrollTop === 0) {
        setDragOffset(0);
        return;
      }
      if (event.cancelable) event.preventDefault();
      recordSample(event.clientY);
      setDragOffset(nextOffset);
    }
  }, []);

  const dragProgress = isDragging && dragOffset > 0 ? Math.min(1, dragOffset / 340) : 0;
  const panelStyle: React.CSSProperties | undefined =
    isDragging && open && dragOffset > 0
      ? { transform: `translate3d(0, ${dragOffset}px, 0)` }
      : undefined;
  const backdropStyle: React.CSSProperties | undefined =
    isDragging && open && dragOffset > 0
      ? { opacity: Math.max(0.12, 1 - dragProgress * 0.85) }
      : undefined;

  return (
    <div
      id="sheet-overlay"
      className={`${open ? 'open' : ''}${isDragging ? ' is-dragging' : ''}`.trim() || undefined}
      aria-hidden={!open}
      inert={!open}
    >
      <div className="sheet-backdrop" style={backdropStyle} onClick={onClose} />
      <div
        ref={panelRef}
        className="sheet-panel"
        style={panelStyle}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div
          className={`sheet-grab-area${isDesktopOrTablet ? ' is-static-header' : ''}`}
          onPointerDown={handleGrabPointerDown}
          onPointerMove={handleGrabPointerMove}
          onPointerUp={(event) => finishDrag(event, false)}
          onPointerCancel={(event) => finishDrag(event, true)}
        >
          {!isDesktopOrTablet ? <div className="sheet-handle" aria-hidden="true" /> : null}
          {headerAlign === 'left' ? (
            <div className="sheet-header-left">
              <div className="sheet-header-left-text">
                <div className="sheet-title-left">{title}</div>
                {subtitle ? <div className="sheet-subtitle-left">{subtitle}</div> : null}
              </div>
              {isDesktopOrTablet ? (
                <CircleButton
                  className="sheet-close-btn"
                  onClick={onClose}
                  aria-label={closeLabel}
                >
                  <CloseIcon size={16} strokeWidth={2.2} />
                </CircleButton>
              ) : null}
            </div>
          ) : (
            <div className="sheet-header">
              <div />
              <div className="sheet-title">{title}</div>
              <div className="sheet-header-trailing">
                {isDesktopOrTablet ? (
                  <CircleButton
                    className="sheet-close-btn"
                    onClick={onClose}
                    aria-label={closeLabel}
                  >
                    <CloseIcon size={16} strokeWidth={2.2} />
                  </CircleButton>
                ) : null}
              </div>
            </div>
          )}
        </div>
        <div
          ref={scrollRef}
          className="sheet-scroll"
          onPointerDown={handleScrollPointerDown}
          onPointerMove={handleScrollPointerMove}
          onPointerUp={(event) => finishDrag(event, false)}
          onPointerCancel={(event) => finishDrag(event, true)}
        >
          {children}
        </div>
        {footer ? (
          <div className={`sheet-footer${footerBorderless ? ' is-borderless' : ''}`}>
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
