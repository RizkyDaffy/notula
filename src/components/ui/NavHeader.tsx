import React from 'react';
import { BackIcon } from '../../design-system/icons/NotulaIcons';

interface CircleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export function CircleButton({ children, className = '', type = 'button', ...rest }: CircleButtonProps) {
  return (
    <button type={type} className={`btn-circle ${className}`.trim()} {...rest}>
      {children}
    </button>
  );
}

interface NavHeaderProps {
  title: string;
  onBack: () => void;
  backLabel: string;
  hideBack?: boolean;
  trailing?: React.ReactNode;
}

export function NavHeader({ title, onBack, backLabel, hideBack = false, trailing }: NavHeaderProps) {
  return (
    <header className="nav-header">
      {hideBack ? (
        <div />
      ) : (
        <CircleButton onClick={onBack} aria-label={backLabel}>
          <BackIcon size={20} strokeWidth={2.2} />
        </CircleButton>
      )}
      <h2 className="nav-title">{title}</h2>
      <div>{trailing}</div>
    </header>
  );
}
