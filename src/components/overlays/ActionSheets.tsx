import { useEffect, useRef, useState } from 'react';
import { BottomSheet } from '../ui/BottomSheet';
import { ToggleSwitch } from '../ui/ToggleSwitch';
import { CheckIcon, PencilIcon, TrashIcon } from '../../design-system/icons/NotulaIcons';
import { formatMMSS } from '../../localization/translations';
import type {
  AudioFormat,
  AudioQuality,
  ContentFilter,
  RecordingItem,
  RecordingMarker,
  SelectOption,
  SortOption,
  VoiceProfile,
  VoiceProfileFilter,
} from '../../types/notula';

interface SelectSheetProps {
  open: boolean;
  title: string;
  options: SelectOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}

export function SelectSheet({
  open,
  title,
  options,
  selectedValue,
  onSelect,
  onClose,
}: SelectSheetProps) {
  return (
    <BottomSheet open={open} title={title} onClose={onClose}>
      <div className="sheet-list">
        {options.map((option) => {
          const isSelected = option.value === selectedValue;
          return (
            <button
              key={option.value}
              type="button"
              className={`sheet-opt${isSelected ? ' selected' : ''}`}
              aria-pressed={isSelected}
              onClick={() => {
                onClose();
                onSelect(option.value);
              }}
            >
              <span>{option.label}</span>
              {isSelected ? <CheckIcon size={18} strokeWidth={2.4} /> : null}
            </button>
          );
        })}
      </div>
    </BottomSheet>
  );
}

interface RenameSheetProps {
  open: boolean;
  recording: RecordingItem | null;
  t: (key: string) => string;
  onSave: (id: string, title: string) => void;
  onClose: () => void;
}

export function RenameSheet({ open, recording, t, onSave, onClose }: RenameSheetProps) {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open && recording) {
      setValue(recording.title);
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 360);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [open, recording]);

  const handleSave = () => {
    const trimmed = value.trim();
    if (recording && trimmed) {
      onSave(recording.id, trimmed);
    }
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      title={t('renameTitle')}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-primary" onClick={handleSave}>
            {t('save')}
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('cancel')}
          </button>
        </>
      }
    >
      <input
        ref={inputRef}
        type="text"
        className="field-input"
        value={value}
        placeholder={t('renamePlaceholder')}
        aria-label={t('renamePlaceholder')}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            handleSave();
          }
        }}
      />
    </BottomSheet>
  );
}

interface FilterSheetProps {
  open: boolean;
  sortBy: SortOption;
  contentFilter: ContentFilter;
  t: (key: string) => string;
  onSortChange: (sort: SortOption) => void;
  onContentFilterChange: (filter: ContentFilter) => void;
  onReset: () => void;
  onClose: () => void;
}

export function FilterSheet({
  open,
  sortBy,
  contentFilter,
  t,
  onSortChange,
  onContentFilterChange,
  onReset,
  onClose,
}: FilterSheetProps) {
  const sortOptions: Array<{ value: SortOption; label: string }> = [
    { value: 'newest', label: t('sortNewest') },
    { value: 'oldest', label: t('sortOldest') },
    { value: 'longest', label: t('sortLongest') },
    { value: 'shortest', label: t('sortShortest') },
    { value: 'title', label: t('sortTitle') },
  ];

  const filterOptions: Array<{ value: ContentFilter; label: string }> = [
    { value: 'all', label: t('filterAll') },
    { value: 'transcript', label: t('filterWithTranscript') },
    { value: 'markers', label: t('filterWithMarkers') },
  ];

  const isFiltered = sortBy !== 'newest' || contentFilter !== 'all';

  return (
    <BottomSheet
      open={open}
      title={t('filterTitle')}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-primary" onClick={onClose}>
            {t('done')}
          </button>
          {isFiltered ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                onReset();
                onClose();
              }}
            >
              {t('filterReset')}
            </button>
          ) : null}
        </>
      }
    >
      <div className="model-sec-label">{t('filterSortBy')}</div>
      <div className="sheet-list">
        {sortOptions.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={`sheet-opt${sortBy === opt.value ? ' selected' : ''}`}
            aria-pressed={sortBy === opt.value}
            onClick={() => onSortChange(opt.value)}
          >
            <span>{opt.label}</span>
            {sortBy === opt.value ? <CheckIcon size={18} strokeWidth={2.4} /> : null}
          </button>
        ))}
      </div>

      <div className="model-sec-label">{t('filterShow')}</div>
      <div className="sheet-list">
        {filterOptions.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={`sheet-opt${contentFilter === opt.value ? ' selected' : ''}`}
            aria-pressed={contentFilter === opt.value}
            onClick={() => onContentFilterChange(opt.value)}
          >
            <span>{opt.label}</span>
            {contentFilter === opt.value ? <CheckIcon size={18} strokeWidth={2.4} /> : null}
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}

interface RecordMoreSheetProps {
  open: boolean;
  mode: 'live' | 'saved';
  quality: AudioQuality;
  format: AudioFormat;
  spokenLanguage: string;
  identifySpeakers: boolean;
  consentReminder: boolean;
  markers: RecordingMarker[];
  t: (key: string) => string;
  onEdit: () => void;
  onDelete: () => void;
  onOpenQuality: () => void;
  onOpenFormat: () => void;
  onOpenLanguage: () => void;
  onToggleSpeakers: () => void;
  onToggleConsent: () => void;
  onJumpToMarker?: (timeSec: number) => void;
  onClose: () => void;
}

/**
 * Unified "Opsi Lainnya" sheet (Gambar 2):
 * - Top card: Edit + Hapus (danger, always triggers confirmation)
 * - Middle card: Kualitas rekaman, Format rekaman, Bahasa lisan, Identifikasi pembicara, Pengingat izin
 * - Bottom section: Penanda (markers list)
 * - No "Selesai" footer button; every change persists immediately.
 */
export function RecordMoreSheet({
  open,
  mode,
  quality,
  format,
  spokenLanguage,
  identifySpeakers,
  consentReminder,
  markers,
  t,
  onEdit,
  onDelete,
  onOpenQuality,
  onOpenFormat,
  onOpenLanguage,
  onToggleSpeakers,
  onToggleConsent,
  onJumpToMarker,
  onClose,
}: RecordMoreSheetProps) {
  const qualityLabel =
    quality === 'High' ? t('vHigh') : quality === 'Lossless' ? t('vLoss') : t('vStd');

  return (
    <BottomSheet open={open} title={t('moreActions')} onClose={onClose}>
      <div className="opsi-stack">
        <div className="opsi-card">
          <button
            type="button"
            className="opsi-row"
            onClick={() => {
              onClose();
              onEdit();
            }}
          >
            <span className="opsi-label">{t('edit')}</span>
            <PencilIcon size={18} strokeWidth={1.85} />
          </button>

          <button
            type="button"
            className="opsi-row is-danger"
            onClick={() => {
              onClose();
              onDelete();
            }}
          >
            <span className="opsi-label">{t('del')}</span>
            <TrashIcon size={18} strokeWidth={1.85} />
          </button>
        </div>

        <div className="opsi-card">
          <button type="button" className="opsi-row" onClick={onOpenQuality}>
            <span className="opsi-label is-bold">{t('iQuality')}</span>
            <span className="opsi-val">{qualityLabel}</span>
          </button>

          <button type="button" className="opsi-row" onClick={onOpenFormat}>
            <span className="opsi-label">{t('iFormat')}</span>
            <span className="opsi-val">{format}</span>
          </button>

          <button type="button" className="opsi-row" onClick={onOpenLanguage}>
            <span className="opsi-label">{t('iSpoken')}</span>
            <span className="opsi-val">
              {spokenLanguage === 'Auto-detect' ? t('vAuto') : spokenLanguage}
            </span>
          </button>

          <div
            className="opsi-row is-static"
            role="button"
            tabIndex={0}
            onClick={onToggleSpeakers}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onToggleSpeakers();
              }
            }}
          >
            <span className="opsi-label is-bold">{t('iSpeakers')}</span>
            <div onClick={(e) => e.stopPropagation()}>
              <ToggleSwitch
                checked={identifySpeakers}
                label={t('iSpeakers')}
                onToggle={onToggleSpeakers}
              />
            </div>
          </div>

          <div
            className="opsi-row is-static"
            role="button"
            tabIndex={0}
            onClick={onToggleConsent}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onToggleConsent();
              }
            }}
          >
            <span className="opsi-label is-bold">{t('iConsent')}</span>
            <div onClick={(e) => e.stopPropagation()}>
              <ToggleSwitch
                checked={consentReminder}
                label={t('iConsent')}
                onToggle={onToggleConsent}
              />
            </div>
          </div>
        </div>

        <div className="opsi-section">
          <div className="opsi-section-label">{t('markersTitle')}</div>
          <div className="opsi-card">
            {markers.length === 0 ? (
              <div className="opsi-row is-static">
                <span className="opsi-val">{t('noMarkers')}</span>
              </div>
            ) : (
              markers.map((marker, idx) => (
                <button
                  key={marker.id}
                  type="button"
                  className="opsi-row"
                  disabled={mode === 'live' && !onJumpToMarker}
                  onClick={() => {
                    if (mode === 'saved' && onJumpToMarker) {
                      onJumpToMarker(marker.timeSec);
                      onClose();
                    }
                  }}
                >
                  <span className="opsi-label">{marker.label || `Marker ${idx + 1}`}</span>
                  <span className="opsi-val tabular">{formatMMSS(marker.timeSec)}</span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}

interface UpgradeSheetProps {
  open: boolean;
  t: (key: string) => string;
  onClose: () => void;
}

export function UpgradeSheet({ open, t, onClose }: UpgradeSheetProps) {
  return (
    <BottomSheet
      open={open}
      title={t('upgradeTitle')}
      onClose={onClose}
      footer={
        <button type="button" className="btn-secondary" onClick={onClose}>
          {t('done')}
        </button>
      }
    >
      <p
        style={{
          textAlign: 'center',
          fontSize: '14px',
          color: 'var(--text-secondary)',
          lineHeight: 1.5,
          padding: '6px 10px 12px',
          margin: 0,
        }}
      >
        {t('upgradeDesc')}
      </p>
    </BottomSheet>
  );
}

interface DiscardConfirmSheetProps {
  open: boolean;
  t: (key: string) => string;
  onDiscard: () => void;
  onClose: () => void;
}

export function DiscardConfirmSheet({ open, t, onDiscard, onClose }: DiscardConfirmSheetProps) {
  return (
    <BottomSheet
      open={open}
      title={t('discardTitle')}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              onClose();
              onDiscard();
            }}
          >
            {t('discardConfirm')}
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('keepRecording')}
          </button>
        </>
      }
    >
      <p
        style={{
          textAlign: 'center',
          fontSize: '14px',
          color: 'var(--text-secondary)',
          lineHeight: 1.45,
          padding: '4px 10px 12px',
          margin: 0,
        }}
      >
        {t('discardDesc')}
      </p>
    </BottomSheet>
  );
}

interface DeleteRecordingConfirmSheetProps {
  open: boolean;
  recording: RecordingItem | null;
  t: (key: string) => string;
  onConfirm: (recording: RecordingItem) => void;
  onClose: () => void;
}

export function DeleteRecordingConfirmSheet({
  open,
  recording,
  t,
  onConfirm,
  onClose,
}: DeleteRecordingConfirmSheetProps) {
  return (
    <BottomSheet
      open={open}
      title={`${t('del')}?`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              if (recording) onConfirm(recording);
              onClose();
            }}
          >
            {t('del')}
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('cancel')}
          </button>
        </>
      }
    >
      <p
        style={{
          textAlign: 'center',
          fontSize: '14px',
          color: 'var(--text-secondary)',
          lineHeight: 1.48,
          padding: '4px 10px 12px',
          margin: 0,
        }}
      >
        {recording ? `${recording.title} will be moved to Recently deleted.` : ''}
      </p>
    </BottomSheet>
  );
}

interface VoiceAssignSheetProps {
  open: boolean;
  profile: VoiceProfile | null;
  onSave: (profileId: string, name: string) => void;
  onClose: () => void;
}

export function VoiceAssignSheet({ open, profile, onSave, onClose }: VoiceAssignSheetProps) {
  const [nameDraft, setNameDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open && profile) {
      setNameDraft(profile.status === 'registered' && profile.name ? profile.name : '');
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 360);
      return () => window.clearTimeout(timer);
    }
    if (!open) {
      setNameDraft('');
    }
    return undefined;
  }, [open, profile]);

  const trimmed = nameDraft.trim();
  const canSave = Boolean(profile && trimmed.length > 0);
  const isRename = profile?.status === 'registered';
  const subtitle = profile ? `Guest #${profile.guestCode}` : undefined;

  const handleSubmit = () => {
    if (!profile || !trimmed) return;
    onSave(profile.id, trimmed);
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      title={isRename ? 'Rename' : 'Assign name'}
      subtitle={subtitle}
      headerAlign="left"
      footerBorderless
      onClose={onClose}
      footer={
        <div className="vp-assign-actions">
          <button type="button" className="vp-sheet-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="vp-sheet-btn is-primary"
            disabled={!canSave}
            onClick={handleSubmit}
          >
            Simpan
          </button>
        </div>
      }
    >
      <label className="vp-assign-label" htmlFor="vp-assign-name-input">
        Nama
      </label>
      <input
        ref={inputRef}
        id="vp-assign-name-input"
        type="text"
        className="vp-assign-input"
        value={nameDraft}
        onChange={(event) => setNameDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && canSave) {
            event.preventDefault();
            handleSubmit();
          }
        }}
        autoComplete="off"
      />
    </BottomSheet>
  );
}

interface VoiceDeleteConfirmSheetProps {
  open: boolean;
  profile: VoiceProfile | null;
  onConfirm: (profile: VoiceProfile) => void;
  onClose: () => void;
}

export function VoiceDeleteConfirmSheet({
  open,
  profile,
  onConfirm,
  onClose,
}: VoiceDeleteConfirmSheetProps) {
  const displayLabel = profile
    ? profile.status === 'registered' && profile.name
      ? profile.name
      : `Guest #${profile.guestCode} (ID)`
    : '';

  return (
    <BottomSheet
      open={open}
      title="Delete voice profile?"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              if (profile) onConfirm(profile);
              onClose();
            }}
          >
            Delete
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <p
        style={{
          textAlign: 'center',
          fontSize: '14px',
          color: 'var(--text-secondary)',
          lineHeight: 1.48,
          padding: '4px 10px 12px',
          margin: 0,
        }}
      >
        {`This will permanently remove ${displayLabel}, including its voice embedding and saved audio sample. Existing transcripts will not be changed.`}
      </p>
    </BottomSheet>
  );
}

interface VoiceFilterSheetProps {
  open: boolean;
  filter: VoiceProfileFilter;
  onChange: (filter: VoiceProfileFilter) => void;
  onClose: () => void;
}

export function VoiceFilterSheet({ open, filter, onChange, onClose }: VoiceFilterSheetProps) {
  const options: Array<{ value: VoiceProfileFilter; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'unregistered', label: 'Needs Identification' },
    { value: 'registered', label: 'Registered' },
  ];

  return (
    <BottomSheet open={open} title="Filter voices" onClose={onClose}>
      <div className="sheet-list">
        {options.map((opt) => {
          const isSelected = filter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              className={`sheet-opt${isSelected ? ' selected' : ''}`}
              aria-pressed={isSelected}
              onClick={() => {
                onChange(opt.value);
                onClose();
              }}
            >
              <span>{opt.label}</span>
              {isSelected ? <CheckIcon size={18} strokeWidth={2.4} /> : null}
            </button>
          );
        })}
      </div>
    </BottomSheet>
  );
}
