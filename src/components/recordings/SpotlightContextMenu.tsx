import React, { useLayoutEffect, useRef, useState } from 'react';
import { PencilIcon, TrashIcon } from '../../design-system/icons/NotulaIcons';
import type { RecordingItem, SpotlightState } from '../../types/notula';
import { RecordingCard } from './RecordingCard';

interface SpotlightContextMenuProps {
  spotlight: SpotlightState | null;
  item: RecordingItem | null;
  shellRef: React.RefObject<HTMLDivElement | null>;
  isPlaying: boolean;
  isActivePlayback: boolean;
  currentTime: number;
  playbackDuration: number;
  editLabel: string;
  deleteLabel: string;
  onClose: () => void;
  onEdit: (item: RecordingItem) => void;
  onDelete: (item: RecordingItem) => void;
  onTogglePlay: (item: RecordingItem) => void;
}

export function SpotlightContextMenu({
  spotlight,
  item,
  shellRef,
  isPlaying,
  isActivePlayback,
  currentTime,
  playbackDuration,
  editLabel,
  deleteLabel,
  onClose,
  onEdit,
  onDelete,
  onTogglePlay,
}: SpotlightContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top: number }>({ left: 16, top: 16 });

  useLayoutEffect(() => {
    if (!spotlight || !item || !shellRef.current) return;
    const shellRect = shellRef.current.getBoundingClientRect();
    const mw = menuRef.current?.offsetWidth || 196;
    const mh = menuRef.current?.offsetHeight || 96;
    const { rect } = spotlight;

    const left = Math.max(16, Math.min(rect.left + rect.width - mw, shellRect.width - mw - 16));
    let top = rect.top + rect.height + 8;
    if (top + mh > shellRect.height - 16) {
      top = rect.top - mh - 8;
    }
    top = Math.max(16, Math.min(top, shellRect.height - mh - 16));
    setMenuPos({ left, top });
  }, [spotlight, item, shellRef, isActivePlayback]);

  if (!spotlight || !item) return null;

  return (
    <div id="ctx-overlay-root" aria-hidden="false">
      <div id="ctx-backdrop" onClick={onClose} />
      <div
        id="ctx-clone-slot"
        style={{
          left: spotlight.rect.left,
          top: spotlight.rect.top,
          width: spotlight.rect.width,
          height: spotlight.rect.height,
        }}
      >
        <RecordingCard
          item={item}
          isClone
          isPlaying={isPlaying}
          isActivePlayback={isActivePlayback}
          currentTime={currentTime}
          playbackDuration={playbackDuration}
          onTogglePlay={onTogglePlay}
        />
      </div>
      <div
        ref={menuRef}
        id="ctx-menu"
        role="menu"
        style={{ left: menuPos.left, top: menuPos.top }}
      >
        <button
          type="button"
          className="ctx-item"
          role="menuitem"
          onClick={() => {
            onClose();
            onEdit(item);
          }}
        >
          <span>{editLabel}</span>
          <PencilIcon size={17} strokeWidth={1.8} />
        </button>
        <div className="ctx-divider" />
        <button
          type="button"
          className="ctx-item danger"
          role="menuitem"
          onClick={() => {
            onClose();
            onDelete(item);
          }}
        >
          <span>{deleteLabel}</span>
          <TrashIcon size={17} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
