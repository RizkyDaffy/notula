import {
  CloseIcon,
  FunnelFilterIcon,
  SearchIcon,
} from '../../design-system/icons/NotulaIcons';

interface SearchFilterBarProps {
  value: string;
  placeholder: string;
  searchAriaLabel?: string;
  filterAriaLabel: string;
  isFiltered: boolean;
  onChange: (value: string) => void;
  onOpenFilter: () => void;
  className?: string;
}

export function SearchFilterBar({
  value,
  placeholder,
  searchAriaLabel,
  filterAriaLabel,
  isFiltered,
  onChange,
  onOpenFilter,
  className,
}: SearchFilterBarProps) {
  const hasValue = value.trim().length > 0;

  return (
    <div className={className ? `vp-toolbar ${className}` : 'vp-toolbar'}>
      <div className="vp-search-pill">
        <SearchIcon size={17} strokeWidth={2} />
        <input
          type="text"
          className="vp-search-input"
          value={value}
          placeholder={placeholder}
          aria-label={searchAriaLabel ?? placeholder}
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
        />
        {hasValue ? (
          <button
            type="button"
            className="vp-clear-btn"
            aria-label="Clear search"
            onClick={() => onChange('')}
          >
            <CloseIcon size={11} strokeWidth={2.6} />
          </button>
        ) : null}
      </div>

      <button
        type="button"
        className={`vp-filter-btn${isFiltered ? ' is-filtered' : ''}`}
        aria-label={filterAriaLabel}
        aria-pressed={isFiltered}
        onClick={onOpenFilter}
      >
        <FunnelFilterIcon size={19} strokeWidth={1.85} />
      </button>
    </div>
  );
}
