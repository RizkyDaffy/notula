import React, { useEffect, useState } from 'react';
import { BottomSheet } from '../ui/BottomSheet';
import { CheckIcon, ShieldIcon } from '../../design-system/icons/NotulaIcons';
import { getStorageEstimate } from '../../storage/audioStore';
import { formatStorage } from '../../localization/translations';
import { CHAT_MODELS, VOICE_MODELS, type ModelSpec } from '../../types/notula';

interface ModelsSheetProps {
  open: boolean;
  chatModelId: string;
  voiceModelId: string;
  t: (key: string) => string;
  onClose: () => void;
  onSelectChatModel: (id: string) => void;
  onSelectVoiceModel: (id: string) => void;
  onDownloadUnavailable: () => void;
}

export function ModelsSheet({
  open,
  chatModelId,
  voiceModelId,
  t,
  onClose,
  onSelectChatModel,
  onSelectVoiceModel,
  onDownloadUnavailable,
}: ModelsSheetProps) {
  const [usageBytes, setUsageBytes] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void getStorageEstimate().then((estimate) => {
      if (!cancelled) setUsageBytes(estimate.usageBytes);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const renderGroup = (
    label: string,
    models: ModelSpec[],
    selectedId: string,
    onPick: (id: string) => void
  ) => (
    <React.Fragment key={label}>
      <div className="model-sec-label">{label}</div>
      <div className="sheet-list">
        {models.map((model) => {
          const isSelected = selectedId === model.id;
          return (
            <div
              key={model.id}
              className="model-row"
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!model.builtIn) {
                  onDownloadUnavailable();
                  return;
                }
                onPick(model.id);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  if (!model.builtIn) {
                    onDownloadUnavailable();
                    return;
                  }
                  onPick(model.id);
                }
              }}
            >
              <div className="model-left">
                <div className="model-name">{model.name}</div>
                <div className="model-badges">
                  {model.builtIn ? (
                    <span className="badge-chip builtin">{t('builtIn')}</span>
                  ) : (
                    <span className="badge-chip">{`${t('local')} · ~${model.label}`}</span>
                  )}
                </div>
              </div>
              <div className="model-right">
                {model.builtIn ? (
                  isSelected ? (
                    <CheckIcon size={18} strokeWidth={2.5} className="detail-check" />
                  ) : null
                ) : (
                  <button
                    type="button"
                    className="btn-dl"
                    onClick={(event) => {
                      event.stopPropagation();
                      onDownloadUnavailable();
                    }}
                  >
                    {t('unavailable')}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </React.Fragment>
  );

  return (
    <BottomSheet
      open={open}
      title={t('modelsTitle')}
      onClose={onClose}
      showCloseButton
      closeLabel={t('done')}
      footer={
        <button type="button" className="btn-primary" onClick={onClose}>
          {t('done')}
        </button>
      }
    >
      <div className="privacy-bar">
        <ShieldIcon size={20} strokeWidth={1.9} />
        <div>
          <div className="privacy-bar-text">{t('modelsPrivacy')}</div>
          <div className="storage-line">
            {`${t('localStorage')}: ${formatStorage(usageBytes)} ${t('used')}`}
          </div>
        </div>
      </div>

      {renderGroup(t('secChatModel'), CHAT_MODELS, chatModelId, onSelectChatModel)}
      {renderGroup(t('secVoiceModel'), VOICE_MODELS, voiceModelId, onSelectVoiceModel)}
    </BottomSheet>
  );
}
