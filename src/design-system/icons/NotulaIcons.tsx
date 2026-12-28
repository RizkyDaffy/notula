import React from 'react';

interface IconProps {
  size?: number;
  strokeWidth?: number;
  className?: string;
}

function SvgBase({
  size = 18,
  strokeWidth = 1.9,
  filled = false,
  className,
  children,
}: IconProps & { filled?: boolean; children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'}
      strokeWidth={filled ? undefined : strokeWidth}
      strokeLinecap={filled ? undefined : 'round'}
      strokeLinejoin={filled ? undefined : 'round'}
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function BackIcon({ size = 20, strokeWidth = 2.2, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M15 18l-6-6 6-6" />
    </SvgBase>
  );
}

export function GearIcon({ size = 24, strokeWidth = 1.8, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </SvgBase>
  );
}

export function SearchIcon({ size = 16, strokeWidth = 2, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <circle cx="11" cy="11" r="8" />
      <path d="M21 21l-4.35-4.35" />
    </SvgBase>
  );
}

export function SlidersIcon({ size = 18, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <line x1="4" y1="6" x2="20" y2="6" />
      <circle cx="9" cy="6" r="2" fill="var(--bg-input, currentColor)" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <circle cx="15" cy="12" r="2" fill="var(--bg-input, currentColor)" />
      <line x1="4" y1="18" x2="20" y2="18" />
      <circle cx="10" cy="18" r="2" fill="var(--bg-input, currentColor)" />
    </SvgBase>
  );
}

export function MoreHorizontalIcon({ size = 20, className }: IconProps) {
  return (
    <SvgBase size={size} filled className={className}>
      <circle cx="6" cy="12" r="1.75" />
      <circle cx="12" cy="12" r="1.75" />
      <circle cx="18" cy="12" r="1.75" />
    </SvgBase>
  );
}

export function FlagIcon({ size = 15, className }: IconProps) {
  return (
    <SvgBase size={size} filled className={className}>
      <path d="M5 3a1 1 0 0 1 1 1v1h11.38a1 1 0 0 1 .8 1.6L16.25 9.5l1.93 2.9a1 1 0 0 1-.8 1.6H6v6a1 1 0 1 1-2 0V4a1 1 0 0 1 1-1z" />
    </SvgBase>
  );
}

export function SparklesIcon({ size = 18, className }: IconProps) {
  return (
    <SvgBase size={size} filled className={className}>
      <path d="M11 2l1.65 5.15L17.8 8.8l-5.15 1.65L11 15.6l-1.65-5.15L4.2 8.8l5.15-1.65L11 2zm7.5 11.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6z" />
    </SvgBase>
  );
}

export function TranscriptBubbleIcon({ size = 20, strokeWidth = 1.8, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
      <path d="M10.2 9.5v2.2c0 .6-.3 1.1-.8 1.4" />
      <path d="M14.2 9.5v2.2c0 .6-.3 1.1-.8 1.4" />
    </SvgBase>
  );
}

export function PlayIcon({ size = 13, className }: IconProps) {
  return (
    <SvgBase size={size} filled className={className}>
      <path d="M6 4l14 8-14 8V4z" />
    </SvgBase>
  );
}

export function PauseIcon({ size = 13, className }: IconProps) {
  return (
    <SvgBase size={size} filled className={className}>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </SvgBase>
  );
}

export function ChevronRightIcon({ size = 16, strokeWidth = 2, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M9 18l6-6-6-6" />
    </SvgBase>
  );
}

export function ChevronSelectIcon({ size = 14, strokeWidth = 2, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M7 9l5-5 5 5" />
      <path d="M7 15l5 5 5-5" />
    </SvgBase>
  );
}

export function CheckIcon({ size = 18, strokeWidth = 2.4, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M20 6L9 17l-5-5" />
    </SvgBase>
  );
}

export function PencilIcon({ size = 17, strokeWidth = 1.8, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </SvgBase>
  );
}

export function TrashIcon({ size = 17, strokeWidth = 1.8, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </SvgBase>
  );
}

export function ShieldIcon({ size = 20, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </SvgBase>
  );
}

export function CloseIcon({ size = 16, strokeWidth = 2.2, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </SvgBase>
  );
}

export function VolumeIcon({ size = 18, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M18.36 5.64a9 9 0 0 1 0 12.73" />
    </SvgBase>
  );
}

export function FunnelFilterIcon({ size = 18, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z" />
    </SvgBase>
  );
}

/* Gambar 1: Bottom dock left button (lines + pencil) */
export function TranscriptEditIcon({ size = 21, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M4 6h14" />
      <path d="M4 11h10" />
      <path d="M4 16h5" />
      <path d="M12.5 18.5l5.6-5.6a1.4 1.4 0 0 1 2 2l-5.6 5.6L11.5 21l1-2.5z" />
    </SvgBase>
  );
}

/* Gambar 1: Bottom dock right button (Ask AI chat bubble with lines) */
export function AskAiChatIcon({ size = 21, strokeWidth = 1.85, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.2 3.2A.5.5 0 0 1 5 19.3V16.5h-.5A.5.5 0 0 1 4 16V5.5z" />
      <path d="M8 8.5h8" />
      <path d="M8 12h5.5" />
    </SvgBase>
  );
}

/* Gambar 3: Full transcript header icons */
export function SparkleFourIcon({ size = 18, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3z" />
    </SvgBase>
  );
}

export function GlobeIcon({ size = 16, strokeWidth = 1.8, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a13.5 13.5 0 0 1 0 18" />
      <path d="M12 3a13.5 13.5 0 0 0 0 18" />
    </SvgBase>
  );
}

export function ChevronDownIcon({ size = 14, strokeWidth = 2.1, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M6 9l6 6 6-6" />
    </SvgBase>
  );
}

export function MinimizeFrameIcon({ size = 18, strokeWidth = 1.85, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 15l3-3 2.5 2.5L16 12l2 2" />
      <path d="M11 8.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5z" fill="currentColor" />
    </SvgBase>
  );
}

export function ExpandFrameIcon({ size = 16, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M14 4h6v6" />
      <path d="M20 4l-6 6" />
      <path d="M10 20H4v-6" />
      <path d="M4 20l6-6" />
    </SvgBase>
  );
}

/* Gambar 4: Ask AI cards, chips, and composer icons */
export function CalendarIcon({ size = 18, strokeWidth = 1.85, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M8 3v4" />
      <path d="M16 3v4" />
      <path d="M3.5 9.5h17" />
      <path d="M8.5 14h2" />
      <path d="M13.5 14h2" />
    </SvgBase>
  );
}

export function DocumentLinesIcon({ size = 18, strokeWidth = 1.85, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <rect x="4.5" y="3.5" width="15" height="17" rx="2.5" />
      <path d="M8.5 8.5h7" />
      <path d="M8.5 12h7" />
      <path d="M8.5 15.5h4.5" />
    </SvgBase>
  );
}

export function CheckSquareIcon({ size = 15, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <path d="M8.5 12l2.5 2.5 4.8-5" />
    </SvgBase>
  );
}

export function GridFourIcon({ size = 15, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
      <circle cx="16.75" cy="16.75" r="3.25" />
    </SvgBase>
  );
}

export function QuestionCircleIcon({ size = 15, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.6a2.4 2.4 0 0 1 4.6.8c0 1.6-2.2 2-2.2 3.3" />
      <circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}

export function PlusIcon({ size = 21, strokeWidth = 2.1, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </SvgBase>
  );
}

export function MicIcon({ size = 20, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <rect x="9" y="3.5" width="6" height="10.5" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21" />
      <path d="M9 21h6" />
    </SvgBase>
  );
}

export function ArrowUpIcon({ size = 19, strokeWidth = 2.3, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M12 19V5" />
      <path d="M6 11l6-6 6 6" />
    </SvgBase>
  );
}

export function StopSquareIcon({ size = 14, className }: IconProps) {
  return (
    <SvgBase size={size} filled className={className}>
      <rect x="5" y="5" width="14" height="14" rx="3" />
    </SvgBase>
  );
}

/* Tablet/Desktop 3-column sidebar icons (matching existing SvgBase style) */
export function SidebarToggleIcon({ size = 20, strokeWidth = 1.85, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M9 4.5v15" />
    </SvgBase>
  );
}

export function GridAllIcon({ size = 18, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
    </SvgBase>
  );
}

export function PhoneIcon({ size = 18, strokeWidth = 1.9, className }: IconProps) {
  return (
    <SvgBase size={size} strokeWidth={strokeWidth} className={className}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </SvgBase>
  );
}
