import React from 'react';
import { ChevronRightIcon, ChevronSelectIcon } from '../../design-system/icons/NotulaIcons';
import { ToggleSwitch } from './ToggleSwitch';

interface SettingsCardProps {
  label?: string;
  children: React.ReactNode;
}

export function SettingsCard({ label, children }: SettingsCardProps) {
  return (
    <section className="s-section">
      {label ? <div className="s-section-label">{label}</div> : null}
      <div className="s-card">{children}</div>
    </section>
  );
}

interface SettingsRowBaseProps {
  title: string;
  sub?: string;
  locked?: boolean;
  value?: string;
}

interface SettingsNavRowProps extends SettingsRowBaseProps {
  kind: 'nav' | 'sel';
  onClick: () => void;
}

interface SettingsToggleRowProps extends SettingsRowBaseProps {
  kind: 'tog';
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
}

interface SettingsStaticRowProps extends SettingsRowBaseProps {
  kind: 'static';
  trailing?: React.ReactNode;
}

export type SettingsRowProps = SettingsNavRowProps | SettingsToggleRowProps | SettingsStaticRowProps;

export function SettingsRow(props: SettingsRowProps) {
  const { title, sub, locked, value } = props;

  if (props.kind === 'tog') {
    return (
      <div className={`s-row static${locked ? ' locked' : ''}`}>
        <div className="s-row-left">
          <span className="s-row-title">{title}</span>
          {sub ? <span className="s-row-sub">{sub}</span> : null}
        </div>
        <div className="s-row-right">
          <ToggleSwitch
            checked={props.checked}
            onToggle={props.onToggle}
            label={title}
            disabled={props.disabled}
          />
        </div>
      </div>
    );
  }

  if (props.kind === 'static') {
    return (
      <div className={`s-row static${locked ? ' locked' : ''}`}>
        <div className="s-row-left">
          <span className="s-row-title">{title}</span>
          {sub ? <span className="s-row-sub">{sub}</span> : null}
        </div>
        {props.trailing ? <div className="s-row-right">{props.trailing}</div> : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`s-row${locked ? ' locked' : ''}`}
      onClick={props.onClick}
    >
      <div className="s-row-left">
        <span className="s-row-title">{title}</span>
        {sub ? <span className="s-row-sub">{sub}</span> : null}
      </div>
      <div className="s-row-right">
        {value ? <span className="s-val">{value}</span> : null}
        <span className="s-chev">
          {props.kind === 'sel' ? (
            <ChevronSelectIcon size={14} strokeWidth={2} />
          ) : (
            <ChevronRightIcon size={16} strokeWidth={2} />
          )}
        </span>
      </div>
    </button>
  );
}
