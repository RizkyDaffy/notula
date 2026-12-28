import { NavHeader } from '../../components/ui/NavHeader';
import { SettingsCard, SettingsRow } from '../../components/ui/SettingsCard';
import {
  CHAT_MODELS,
  VOICE_MODELS,
  type AppLanguage,
  type AppearanceMode,
  type AudioFormat,
  type AudioQuality,
  type AutoDeleteWindow,
  type CaptureMode,
  type NotulaSettings,
  type SelectOption,
  type SubpageRoute,
} from '../../types/notula';

interface SettingsScreenProps {
  className: string;
  settings: NotulaSettings;
  t: (key: string) => string;
  onBack: () => void;
  onUpdateSetting: <K extends keyof NotulaSettings>(key: K, value: NotulaSettings[K]) => void;
  onOpenSelect: (title: string, options: SelectOption[], value: string, onPick: (val: string) => void) => void;
  onOpenModels: () => void;
  onOpenUpgrade: () => void;
  onOpenSubpage: (route: SubpageRoute, title: string) => void;
}

export function SettingsScreen({
  className,
  settings,
  t,
  onBack,
  onUpdateSetting,
  onOpenSelect,
  onOpenModels,
  onOpenUpgrade,
  onOpenSubpage,
}: SettingsScreenProps) {
  const chatModelName =
    CHAT_MODELS.find((m) => m.id === settings.chatModelId)?.name ?? CHAT_MODELS[0].name;
  const voiceModelName =
    VOICE_MODELS.find((m) => m.id === settings.voiceModelId)?.name ?? VOICE_MODELS[0].name;

  const appearanceLabel =
    settings.appearance === 'Dark'
      ? t('vDark')
      : settings.appearance === 'Light'
        ? t('vLight')
        : t('vSystem');

  const captureLabel =
    settings.captureMode === 'Upload' ? t('vUpload') : t('vInPerson');

  const qualityLabel =
    settings.quality === 'High'
      ? t('vHigh')
      : settings.quality === 'Lossless'
        ? t('vLoss')
        : t('vStd');

  const autoDelLabel =
    settings.autoDeleteAudio === '7 days'
      ? t('v7d')
      : settings.autoDeleteAudio === '30 days'
        ? t('v30d')
        : settings.autoDeleteAudio === '90 days'
          ? t('v90d')
          : t('vNever');

  return (
    <section className={`screen ${className}`} id="screen-settings" aria-label={t('settings')}>
      <NavHeader title={t('settings')} onBack={onBack} backLabel={t('homeTitle')} />

      <div className="scroll-body settings-pad" id="settings-body">
        <SettingsCard label={t('secAccount')}>
          <SettingsRow
            kind="nav"
            title={t('iProfile')}
            sub={t('sProfile')}
            onClick={() => onOpenSubpage('profile', t('iProfile'))}
          />
          <SettingsRow
            kind="nav"
            title={t('iPlan')}
            sub={settings.isPro ? t('sPlanPro') : t('sPlanFree')}
            onClick={() => onOpenSubpage('plan', t('iPlan'))}
          />
        </SettingsCard>

        <SettingsCard label={t('secGeneral')}>
          <SettingsRow
            kind="sel"
            title={t('iLang')}
            value={settings.language}
            onClick={() =>
              onOpenSelect(
                t('iLang'),
                [
                  { value: 'English', label: 'English' },
                  { value: 'Bahasa Indonesia', label: 'Bahasa Indonesia' },
                  { value: 'Español', label: 'Español' },
                  { value: '日本語', label: '日本語' },
                ],
                settings.language,
                (val) => onUpdateSetting('language', val as AppLanguage)
              )
            }
          />
          <SettingsRow
            kind="sel"
            title={t('iAppearance')}
            value={appearanceLabel}
            onClick={() =>
              onOpenSelect(
                t('iAppearance'),
                [
                  { value: 'System', label: t('vSystem') },
                  { value: 'Light', label: t('vLight') },
                  { value: 'Dark', label: t('vDark') },
                ],
                settings.appearance,
                (val) => onUpdateSetting('appearance', val as AppearanceMode)
              )
            }
          />
          <SettingsRow
            kind="sel"
            title={t('iModel')}
            sub={`${chatModelName} · ${voiceModelName}`}
            onClick={onOpenModels}
          />
        </SettingsCard>

        <SettingsCard label={t('secRecording')}>
          <SettingsRow
            kind="sel"
            title={t('iCapture')}
            sub={t('sCapture')}
            value={captureLabel}
            onClick={() =>
              onOpenSelect(
                t('iCapture'),
                [
                  { value: 'In-person', label: t('vInPerson') },
                  { value: 'Upload', label: t('vUpload') },
                ],
                settings.captureMode,
                (val) => onUpdateSetting('captureMode', val as CaptureMode)
              )
            }
          />
          <SettingsRow
            kind="sel"
            title={t('iMic')}
            value={
              settings.microphone === 'Default Microphone' ? t('vDefMic') : settings.microphone
            }
            onClick={() =>
              onOpenSelect(
                t('iMic'),
                [
                  { value: 'Default Microphone', label: t('vDefMic') },
                  { value: 'Built-in Mic', label: 'Built-in Mic' },
                  { value: 'USB Mic', label: 'USB Mic' },
                ],
                settings.microphone,
                (val) => onUpdateSetting('microphone', val)
              )
            }
          />
          <SettingsRow
            kind="tog"
            title={t('iMute')}
            checked={settings.muteAppSounds}
            onToggle={() => onUpdateSetting('muteAppSounds', !settings.muteAppSounds)}
          />
          <SettingsRow
            kind="tog"
            title={t('iManual')}
            sub={t('sManual')}
            checked={settings.nameManually}
            onToggle={() => onUpdateSetting('nameManually', !settings.nameManually)}
          />
          <SettingsRow
            kind="tog"
            title={t('iConsent')}
            sub={t('sConsent')}
            checked={settings.consentReminder}
            onToggle={() => onUpdateSetting('consentReminder', !settings.consentReminder)}
          />
          <SettingsRow
            kind="sel"
            title={t('iFormat')}
            value={settings.format}
            onClick={() =>
              onOpenSelect(
                t('iFormat'),
                [
                  { value: 'M4A', label: 'M4A' },
                  { value: 'WAV', label: 'WAV' },
                  { value: 'MP3', label: 'MP3' },
                ],
                settings.format,
                (val) => onUpdateSetting('format', val as AudioFormat)
              )
            }
          />
          <SettingsRow
            kind="sel"
            title={t('iQuality')}
            sub={settings.isPro ? undefined : t('sUpgrade')}
            locked={!settings.isPro}
            value={qualityLabel}
            onClick={() => {
              if (!settings.isPro) {
                onOpenUpgrade();
                return;
              }
              onOpenSelect(
                t('iQuality'),
                [
                  { value: 'Standard', label: t('vStd') },
                  { value: 'High', label: t('vHigh') },
                  { value: 'Lossless', label: t('vLoss') },
                ],
                settings.quality,
                (val) => onUpdateSetting('quality', val as AudioQuality)
              );
            }}
          />
        </SettingsCard>

        <SettingsCard label={t('secTranscription')}>
          <SettingsRow
            kind="sel"
            title={t('iSpoken')}
            value={
              settings.spokenLanguage === 'Auto-detect' ? t('vAuto') : settings.spokenLanguage
            }
            onClick={() =>
              onOpenSelect(
                t('iSpoken'),
                [
                  { value: 'Auto-detect', label: t('vAuto') },
                  { value: 'English', label: 'English' },
                  { value: 'Bahasa Indonesia', label: 'Bahasa Indonesia' },
                  { value: 'Español', label: 'Español' },
                  { value: '日本語', label: '日本語' },
                ],
                settings.spokenLanguage,
                (val) => onUpdateSetting('spokenLanguage', val)
              )
            }
          />
          <SettingsRow
            kind="tog"
            title={t('iSpeakers')}
            sub={t('sSpeakers')}
            checked={settings.identifySpeakers}
            onToggle={() => onUpdateSetting('identifySpeakers', !settings.identifySpeakers)}
          />
          <SettingsRow
            kind="nav"
            title={t('iVoices')}
            sub={t('sVoices')}
            onClick={() => onOpenSubpage('voices', t('iVoices'))}
          />
          <SettingsRow
            kind="nav"
            title={t('iVocab')}
            sub={t('sVocab')}
            onClick={() => onOpenSubpage('vocab', t('iVocab'))}
          />
        </SettingsCard>

        <SettingsCard label={t('secAgent')}>
          <SettingsRow
            kind="sel"
            title={t('iSummaryLang')}
            value={
              settings.summaryLanguage === 'Same as meeting'
                ? t('vSame')
                : settings.summaryLanguage
            }
            onClick={() =>
              onOpenSelect(
                t('iSummaryLang'),
                [
                  { value: 'Same as meeting', label: t('vSame') },
                  { value: 'English', label: 'English' },
                  { value: 'Bahasa Indonesia', label: 'Bahasa Indonesia' },
                  { value: 'Español', label: 'Español' },
                  { value: '日本語', label: '日本語' },
                ],
                settings.summaryLanguage,
                (val) => onUpdateSetting('summaryLanguage', val)
              )
            }
          />
          <SettingsRow
            kind="tog"
            title={t('iDraft')}
            sub={t('sAfter')}
            checked={settings.draftMinutes}
            onToggle={() => onUpdateSetting('draftMinutes', !settings.draftMinutes)}
          />
          <SettingsRow
            kind="tog"
            title={t('iActions')}
            sub={t('sAfter')}
            checked={settings.extractActions}
            onToggle={() => onUpdateSetting('extractActions', !settings.extractActions)}
          />
          <SettingsRow
            kind="nav"
            title={t('iTemplate')}
            onClick={() => onOpenSubpage('template', t('iTemplate'))}
          />
        </SettingsCard>

        <SettingsCard label={t('secPrivacy')}>
          <SettingsRow
            kind="sel"
            title={t('iAutoDel')}
            sub={t('sAutoDel')}
            value={autoDelLabel}
            onClick={() =>
              onOpenSelect(
                t('iAutoDel'),
                [
                  { value: 'Never', label: t('vNever') },
                  { value: '7 days', label: t('v7d') },
                  { value: '30 days', label: t('v30d') },
                  { value: '90 days', label: t('v90d') },
                ],
                settings.autoDeleteAudio,
                (val) => onUpdateSetting('autoDeleteAudio', val as AutoDeleteWindow)
              )
            }
          />
          <SettingsRow
            kind="nav"
            title={t('iDelSynced')}
            onClick={() => onOpenSubpage('del-synced', t('iDelSynced'))}
          />
          <SettingsRow
            kind="nav"
            title={t('iRecDeleted')}
            onClick={() => onOpenSubpage('rec-deleted', t('iRecDeleted'))}
          />
          <SettingsRow
            kind="nav"
            title={t('iExport')}
            onClick={() => onOpenSubpage('export', t('iExport'))}
          />
          <SettingsRow
            kind="nav"
            title={t('iPrivacy')}
            onClick={() => onOpenSubpage('privacy', t('iPrivacy'))}
          />
        </SettingsCard>
      </div>
    </section>
  );
}
