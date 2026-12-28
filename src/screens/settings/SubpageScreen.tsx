import React, { useEffect, useState } from 'react';
import { NavHeader } from '../../components/ui/NavHeader';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { CheckIcon } from '../../design-system/icons/NotulaIcons';
import { VoiceProfilesView } from './VoiceProfilesView';
import type { VoiceSamplePlayerController } from '../../hooks/useVoiceSamplePlayer';
import {
  type ExportFormat,
  type MinutesTemplate,
  type NotulaSettings,
  type RecordingItem,
  type SubpageRoute,
  type UserProfile,
  type VoiceProfile,
  type VoiceProfileFilter,
} from '../../types/notula';

interface SubpageScreenProps {
  className: string;
  route: SubpageRoute;
  title: string;
  settings: NotulaSettings;
  profile: UserProfile;
  voiceProfiles: VoiceProfile[];
  voiceFilter: VoiceProfileFilter;
  voicePlayer: VoiceSamplePlayerController;
  vocab: string[];
  recordings: RecordingItem[];
  deletedItems: RecordingItem[];
  t: (key: string, params?: Record<string, string | number>) => string;
  onBack: () => void;
  onSaveProfile: (profile: UserProfile) => void;
  onOpenUpgrade: () => void;
  onOpenVoiceFilter: () => void;
  onAssignVoiceName: (profile: VoiceProfile) => void;
  onDeleteVoiceProfile: (profile: VoiceProfile) => void;
  onUpdateVocab: (next: string[]) => void;
  onSelectTemplate: (template: MinutesTemplate) => void;
  onDeleteSynced: () => void;
  onRestoreDeleted: (id: string) => void;
  onPermanentlyDelete: (id: string) => void;
  onExport: (format: ExportFormat) => Promise<void>;
  onToggleOptOut: () => void;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? '')
    .join('')
    .toUpperCase();
}

const TEMPLATES: MinutesTemplate[] = [
  'Standard',
  'Executive Summary',
  'Action Items',
  'Detailed Notes',
];

const EXPORT_FORMATS: ExportFormat[] = ['JSON', 'Markdown', 'PDF'];
const REDESIGNED_ROUTES: SubpageRoute[] = ['profile', 'plan', 'vocab', 'del-synced'];

export function SubpageScreen({
  className,
  route,
  title,
  settings,
  profile,
  voiceProfiles,
  voiceFilter,
  voicePlayer,
  vocab,
  recordings,
  deletedItems,
  t,
  onBack,
  onSaveProfile,
  onOpenUpgrade,
  onOpenVoiceFilter,
  onAssignVoiceName,
  onDeleteVoiceProfile,
  onUpdateVocab,
  onSelectTemplate,
  onDeleteSynced,
  onRestoreDeleted,
  onPermanentlyDelete,
  onExport,
  onToggleOptOut,
}: SubpageScreenProps) {
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [emailDraft, setEmailDraft] = useState(profile.email);
  const [entryDraft, setEntryDraft] = useState('');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('JSON');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setNameDraft(profile.name);
    setEmailDraft(profile.email);
    setEntryDraft('');
  }, [route, profile.name, profile.email]);

  const isDetailLayout = REDESIGNED_ROUTES.includes(route);
  const totalMinutesUsed = Math.round(
    recordings.reduce((sum, item) => sum + (item.durationSec || 0), 0) / 60
  );
  const usagePct = Math.min(100, Math.round((totalMinutesUsed / 300) * 100));
  const syncedCount = recordings.filter((item) => item.synced).length;

  const handleProfileSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedEmail = emailDraft.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return;
    }
    onSaveProfile({
      name: nameDraft.trim() || profile.name,
      email: trimmedEmail || profile.email,
    });
  };

  const handleAddEntry = (event: React.FormEvent) => {
    event.preventDefault();
    const value = entryDraft.trim();
    if (!value) return;
    if (route === 'vocab') {
      onUpdateVocab([value, ...vocab]);
    }
    setEntryDraft('');
  };

  const handleExportClick = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await onExport(exportFormat);
    } finally {
      setExporting(false);
    }
  };

  let footer: React.ReactNode = null;
  if (route === 'profile') {
    footer = (
      <button type="submit" form="profile-detail-form" className="btn-primary">
        {t('detailSaveProfile')}
      </button>
    );
  } else if (route === 'plan' && !settings.isPro) {
    footer = (
      <button type="button" className="btn-primary" onClick={onOpenUpgrade}>
        {t('detailUpgrade')}
      </button>
    );
  } else if (route === 'vocab') {
    footer = (
      <form className="inline-add" onSubmit={handleAddEntry}>
        <input
          type="text"
          className="field-input"
          value={entryDraft}
          onChange={(event) => setEntryDraft(event.target.value)}
          placeholder={t('detailTerm')}
          aria-label={t('detailTerm')}
        />
        <button type="submit" className="btn-add">
          {t('add')}
        </button>
      </form>
    );
  } else if (route === 'del-synced') {
    footer = (
      <button
        type="button"
        className="btn-danger"
        disabled={syncedCount === 0}
        onClick={onDeleteSynced}
      >
        {t('iDelSynced')}
      </button>
    );
  } else if (route === 'export') {
    footer = (
      <button
        type="button"
        className="btn-primary"
        disabled={exporting}
        onClick={() => void handleExportClick()}
      >
        {`${t('detailExportData')} (${exportFormat})`}
      </button>
    );
  }

  return (
    <section
      className={`screen${isDetailLayout ? ' detail-layout' : ''} ${className}`}
      id="screen-subpage"
      data-route={route}
      aria-label={title}
    >
      <NavHeader title={title} onBack={onBack} backLabel={t('settings')} />

      <div className="scroll-body settings-pad" id="subpage-body">
        {route === 'profile' ? (
          <form id="profile-detail-form" className="detail-content" onSubmit={handleProfileSubmit}>
            <div className="detail-avatar" aria-hidden="true">
              {getInitials(nameDraft || profile.name)}
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="detail-full-name">
                {t('detailFullName')}
              </label>
              <input
                id="detail-full-name"
                type="text"
                className="field-input"
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                autoComplete="name"
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="detail-email">
                {t('detailEmail')}
              </label>
              <input
                id="detail-email"
                type="email"
                className="field-input"
                value={emailDraft}
                onChange={(event) => setEmailDraft(event.target.value)}
                autoComplete="email"
              />
            </div>
          </form>
        ) : null}

        {route === 'plan' ? (
          <div className="detail-content">
            <div className="detail-label">{t('detailCurrentPlan')}</div>
            <span className="detail-plan-badge">
              {settings.isPro ? t('detailPro') : t('sPlanFree')}
            </span>
            <div className="s-row-title">
              {settings.isPro ? t('detailUnlimited') : t('detailMonthly')}
            </div>
            <div
              className="detail-usage-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={300}
              aria-valuenow={totalMinutesUsed}
              aria-label={t('detailMonthly')}
            >
              <span style={{ width: `${usagePct}%` }} />
            </div>
            <div className="s-row-sub">
              {settings.isPro
                ? t('detailProFeatures')
                : t('detailMinutesUsed', { used: totalMinutesUsed })}
            </div>
          </div>
        ) : null}

        {route === 'voices' ? (
          <VoiceProfilesView
            profiles={voiceProfiles}
            filter={voiceFilter}
            player={voicePlayer}
            onOpenFilter={onOpenVoiceFilter}
            onAssignName={onAssignVoiceName}
            onDeleteProfile={onDeleteVoiceProfile}
          />
        ) : null}

        {route === 'vocab' ? (
          <div className="detail-content">
            <div className="detail-label">{`${t('detailTerms')} (${vocab.length})`}</div>
            {vocab.map((entry, idx) => (
              <div key={`${entry}-${idx}`} className="s-row static">
                <div className="s-row-left">
                  <span className="s-row-title">{entry}</span>
                </div>
                <button
                  type="button"
                  className="btn-icon-rm"
                  aria-label={`${t('del')}: ${entry}`}
                  onClick={() => onUpdateVocab(vocab.filter((_, i) => i !== idx))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {route === 'template' ? (
          <div className="s-card">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl}
                type="button"
                className="s-row"
                aria-pressed={settings.minutesTemplate === tpl}
                onClick={() => onSelectTemplate(tpl)}
              >
                <span className="s-row-title">{tpl}</span>
                {settings.minutesTemplate === tpl ? (
                  <CheckIcon size={18} strokeWidth={2.4} className="detail-check" />
                ) : null}
              </button>
            ))}
          </div>
        ) : null}

        {route === 'del-synced' ? (
          <div className="detail-content">
            <div className="detail-confirm">
              <div className="s-row-title">{t('detailDeleteQuestion')}</div>
              <div className="s-row-sub">
                {syncedCount === 0 ? t('detailNoSynced') : t('detailDeleteDescription')}
              </div>
            </div>
          </div>
        ) : null}

        {route === 'rec-deleted' ? (
          <div className="s-card">
            {deletedItems.length === 0 ? (
              <div className="empty-state">{t('emptyTab')}</div>
            ) : (
              deletedItems.map((item) => (
                <div key={item.id} className="s-row static">
                  <div className="s-row-left">
                    <span className="s-row-title">{item.title}</span>
                    <span className="s-row-sub">{item.date}</span>
                  </div>
                  <div className="s-row-right">
                    <button
                      type="button"
                      className="pill-mini"
                      onClick={() => onRestoreDeleted(item.id)}
                    >
                      {t('restore')}
                    </button>
                    <button
                      type="button"
                      className="pill-mini danger"
                      onClick={() => onPermanentlyDelete(item.id)}
                    >
                      {t('del')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : null}

        {route === 'export' ? (
          <section className="s-section">
            <div className="s-section-label">{t('detailExportFormat')}</div>
            <div className="s-card" role="group" aria-label={t('detailExportFormat')}>
              {EXPORT_FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className="s-row"
                  aria-pressed={exportFormat === fmt}
                  onClick={() => setExportFormat(fmt)}
                >
                  <span className="s-row-title">{fmt}</span>
                  {exportFormat === fmt ? (
                    <CheckIcon size={18} strokeWidth={2.4} className="detail-check" />
                  ) : null}
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {route === 'privacy' ? (
          <section className="s-section">
            <div className="s-section-label">{t('detailSecurity')}</div>
            <div className="s-card">
              <div className="s-row static">
                <div className="s-row-left">
                  <span className="s-row-title">{t('detailEncryption')}</span>
                  <span className="s-row-sub">{t('detailEncryptionSub')}</span>
                </div>
              </div>
              <div
                className="s-row static privacy-toggle-row"
                onClick={() => onToggleOptOut()}
              >
                <div className="s-row-left">
                  <span className="s-row-title">{t('detailOptOut')}</span>
                  <span className="s-row-sub">{t('detailOptOutSub')}</span>
                </div>
                <ToggleSwitch
                  checked={settings.optOutAITraining}
                  label={t('detailOptOut')}
                  onToggle={onToggleOptOut}
                />
              </div>
            </div>
          </section>
        ) : null}
      </div>

      {footer ? (
        <div className="detail-footer" id="subpage-footer">
          {footer}
        </div>
      ) : null}
    </section>
  );
}
