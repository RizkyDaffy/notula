interface ToggleSwitchProps {
  checked: boolean;
  onToggle: () => void;
  label: string;
  disabled?: boolean;
}

export function ToggleSwitch({ checked, onToggle, label, disabled = false }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      className="toggle"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      <span className="toggle-knob" />
    </button>
  );
}
