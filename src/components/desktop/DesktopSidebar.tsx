import {
  GearIcon,
  GridAllIcon,
  MicIcon,
  PhoneIcon,
  SidebarToggleIcon,
} from '../../design-system/icons/NotulaIcons';
import type { HomeTab } from '../../types/notula';

interface DesktopSidebarProps {
  collapsed: boolean;
  activeTab: HomeTab;
  settingsActive: boolean;
  counts: Record<HomeTab, number>;
  t: (key: string) => string;
  onToggleCollapse: () => void;
  onOpenSettings: () => void;
  onSelectTab: (tab: HomeTab) => void;
}

export function DesktopSidebar({
  collapsed,
  activeTab,
  settingsActive,
  counts,
  t,
  onToggleCollapse,
  onOpenSettings,
  onSelectTab,
}: DesktopSidebarProps) {
  const items: Array<{ id: HomeTab; label: string; icon: React.ReactNode }> = [
    { id: 'all', label: t('tabAll'), icon: <GridAllIcon size={18} strokeWidth={1.9} /> },
    { id: 'recorder', label: t('tabRecorder'), icon: <MicIcon size={18} strokeWidth={1.9} /> },
    { id: 'calls', label: t('tabCalls'), icon: <PhoneIcon size={18} strokeWidth={1.9} /> },
  ];

  return (
    <aside
      className={`dt-sidebar${collapsed ? ' is-collapsed' : ''}`}
      aria-label={t('recordingsTitle')}
    >
      <div className="dt-sidebar-top">
        <button
          type="button"
          className="dt-icon-btn"
          aria-label={collapsed ? t('expandSidebar') : t('collapseSidebar')}
          title={collapsed ? t('expandSidebar') : t('collapseSidebar')}
          onClick={onToggleCollapse}
        >
          <SidebarToggleIcon size={20} strokeWidth={1.85} />
        </button>
        <button
          type="button"
          className={`dt-icon-btn${settingsActive ? ' is-active' : ''}`}
          aria-label={t('settings')}
          title={t('settings')}
          aria-pressed={settingsActive}
          onClick={onOpenSettings}
        >
          <GearIcon size={20} strokeWidth={1.85} />
        </button>
      </div>

      <nav className="dt-sidebar-nav" aria-label="Categories">
        {items.map((item) => {
          const isActive = !settingsActive && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`dt-nav-item${isActive ? ' is-active' : ''}`}
              aria-pressed={isActive}
              title={collapsed ? `${item.label} (${counts[item.id]})` : undefined}
              onClick={() => onSelectTab(item.id)}
            >
              <span className="dt-nav-icon">{item.icon}</span>
              {!collapsed ? (
                <>
                  <span className="dt-nav-label">{item.label}</span>
                  <span className="dt-nav-count">{counts[item.id]}</span>
                </>
              ) : null}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
