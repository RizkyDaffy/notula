import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GearIcon } from '../../design-system/icons/NotulaIcons';
import { SearchFilterBar } from '../../components/ui/SearchFilterBar';
import { RecordingCard } from '../../components/recordings/RecordingCard';
import type { ContentFilter, HomeTab, RecordingItem, SortOption } from '../../types/notula';

interface HomeScreenProps {
  className: string;
  recordings: RecordingItem[];
  activeTab: HomeTab;
  searchQuery: string;
  sortBy: SortOption;
  contentFilter: ContentFilter;
  activePlaybackId: string | null;
  isPlaying: boolean;
  currentTime: number;
  playbackDuration: number;
  heldRecordingId: string | null;
  isSplitLayout?: boolean;
  selectedRecordingId?: string | null;
  liveSessionOpen?: boolean;
  showingLiveInDetail?: boolean;
  t: (key: string) => string;
  onSearchChange: (q: string) => void;
  onTabChange: (tab: HomeTab) => void;
  onOpenFilter: () => void;
  onOpenSettings: () => void;
  onStartRecord: () => void;
  onReturnToLive?: () => void;
  onOpenRecording: (item: RecordingItem) => void;
  onTogglePlay: (item: RecordingItem) => void;
  onRequestContextMenu: (item: RecordingItem, el: HTMLDivElement) => void;
  onScrollList: () => void;
  registerCardRef: (id: string, el: HTMLDivElement | null) => void;
}

function getDateGroupLabel(createdAt: number): string {
  if (!Number.isFinite(createdAt) || createdAt <= 0) return '—';
  const d = new Date(createdAt);
  return String(d.getDate()).padStart(2, '0');
}

function getDateGroupKey(createdAt: number): string {
  if (!Number.isFinite(createdAt) || createdAt <= 0) return 'unknown';
  const d = new Date(createdAt);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function HomeScreen({
  className,
  recordings,
  activeTab,
  searchQuery,
  sortBy,
  contentFilter,
  activePlaybackId,
  isPlaying,
  currentTime,
  playbackDuration,
  heldRecordingId,
  isSplitLayout = false,
  selectedRecordingId = null,
  liveSessionOpen = false,
  showingLiveInDetail = false,
  t,
  onSearchChange,
  onTabChange,
  onOpenFilter,
  onOpenSettings,
  onStartRecord,
  onReturnToLive,
  onOpenRecording,
  onTogglePlay,
  onRequestContextMenu,
  onScrollList,
  registerCardRef,
}: HomeScreenProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const [scrollVisible, setScrollVisible] = useState(false);
  const [thumbStyle, setThumbStyle] = useState<{ height: number; top: number }>({
    height: 0,
    top: 0,
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = recordings.filter((item) => {
      const tabOk = activeTab === 'all' || item.category === activeTab;
      const qOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.date.toLowerCase().includes(q);
      const contentOk =
        contentFilter === 'all'
          ? true
          : contentFilter === 'transcript'
            ? Boolean(item.transcript && item.transcript.length > 0)
            : Boolean(item.markers && item.markers.length > 0);
      return tabOk && qOk && contentOk;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return a.createdAt - b.createdAt;
        case 'longest':
          return (b.durationSec || 0) - (a.durationSec || 0);
        case 'shortest':
          return (a.durationSec || 0) - (b.durationSec || 0);
        case 'title':
          return a.title.localeCompare(b.title);
        case 'newest':
        default:
          return b.createdAt - a.createdAt;
      }
    });
    return sorted;
  }, [recordings, activeTab, searchQuery, sortBy, contentFilter]);

  // Date grouping used strictly in tablet/desktop list column (matches structural reference)
  const grouped = useMemo(() => {
    if (!isSplitLayout || sortBy === 'title' || sortBy === 'longest' || sortBy === 'shortest') {
      return [{ key: 'flat', label: '', items: filtered }];
    }
    const groups: Array<{ key: string; label: string; items: RecordingItem[] }> = [];
    for (const item of filtered) {
      const key = getDateGroupKey(item.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.key === key) {
        last.items.push(item);
      } else {
        groups.push({ key, label: getDateGroupLabel(item.createdAt), items: [item] });
      }
    }
    return groups;
  }, [filtered, isSplitLayout, sortBy]);

  const updateScrollIndicator = useCallback((show: boolean) => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const trackHeight = Math.max(0, clientHeight - 10);
    if (scrollHeight <= clientHeight + 2) {
      setScrollVisible(false);
      return;
    }
    const thumbH = Math.max(30, (clientHeight / scrollHeight) * trackHeight);
    const maxScroll = Math.max(1, scrollHeight - clientHeight);
    const top = (scrollTop / maxScroll) * Math.max(0, trackHeight - thumbH);
    setThumbStyle({ height: thumbH, top });

    if (show) {
      setScrollVisible(true);
      if (fadeTimerRef.current !== null) window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = window.setTimeout(() => {
        setScrollVisible(false);
      }, 900);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) window.clearTimeout(fadeTimerRef.current);
    };
  }, []);

  const handleScroll = () => {
    onScrollList();
    updateScrollIndicator(true);
  };

  const tabs: Array<{ id: HomeTab; label: string }> = [
    { id: 'all', label: t('tabAll') },
    { id: 'recorder', label: t('tabRecorder') },
    { id: 'calls', label: t('tabCalls') },
  ];

  const isFiltered = sortBy !== 'newest' || contentFilter !== 'all';

  return (
    <section
      className={`screen ${className}${isSplitLayout ? ' is-split-list' : ''}`}
      id="screen-home"
      aria-label={isSplitLayout ? t('recordingsTitle') : t('homeTitle')}
    >
      <header className="home-header">
        <h1 className="home-title">{isSplitLayout ? t('recordingsTitle') : t('homeTitle')}</h1>
        {!isSplitLayout ? (
          <button
            type="button"
            className="btn-gear"
            aria-label={t('settings')}
            onClick={onOpenSettings}
          >
            <GearIcon size={24} strokeWidth={1.8} />
          </button>
        ) : null}
      </header>

      <div className="search-wrap">
        <SearchFilterBar
          value={searchQuery}
          placeholder={t('searchPlaceholder')}
          searchAriaLabel={t('searchPlaceholder')}
          filterAriaLabel={t('filterTitle')}
          isFiltered={isFiltered}
          onChange={onSearchChange}
          onOpenFilter={onOpenFilter}
        />
      </div>

      {!isSplitLayout ? (
        <nav className="tabs-row" aria-label="Filters">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`tab-pill${activeTab === tab.id ? ' active' : ''}`}
              aria-pressed={activeTab === tab.id}
              onClick={() => onTabChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      ) : null}

      {isSplitLayout && liveSessionOpen && !showingLiveInDetail ? (
        <button
          type="button"
          className="dt-live-resume-bar"
          onClick={onReturnToLive}
        >
          <span className="dt-live-dot" aria-hidden="true" />
          <span>{t('liveInProgress')}</span>
        </button>
      ) : null}

      <div className="list-stage">
        <div
          ref={scrollRef}
          className="scroll-body list-pad"
          id="recordings-list"
          onScroll={handleScroll}
        >
          {filtered.length === 0 ? (
            <div className="empty-state">
              {searchQuery.trim() || isFiltered ? t('emptySearch') : t('emptyTab')}
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.key} className={group.label ? 'dt-date-group' : undefined}>
                {group.label ? <div className="dt-date-label">{group.label}</div> : null}
                {group.items.map((item) => {
                  const isActivePlayback = activePlaybackId === item.id;
                  const isSelected = isSplitLayout && !showingLiveInDetail && selectedRecordingId === item.id;
                  return (
                    <RecordingCard
                      key={item.id}
                      item={item}
                      isActivePlayback={isActivePlayback}
                      isPlaying={isActivePlayback && isPlaying}
                      isSelected={isSelected}
                      currentTime={isActivePlayback ? currentTime : 0}
                      playbackDuration={isActivePlayback ? playbackDuration : item.durationSec}
                      isHeldOrigin={heldRecordingId === item.id}
                      onTogglePlay={onTogglePlay}
                      onOpenRecording={onOpenRecording}
                      onRequestContextMenu={onRequestContextMenu}
                      registerCardRef={registerCardRef}
                    />
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div
          className={`scroll-indicator-track${scrollVisible ? ' visible' : ''}`}
          aria-hidden="true"
        >
          <div
            className="scroll-indicator-thumb"
            style={{
              height: `${thumbStyle.height}px`,
              transform: `translate3d(0, ${thumbStyle.top}px, 0)`,
            }}
          />
        </div>
      </div>

      <div className="fab-dock">
        <button
          type="button"
          className="fab-ring"
          aria-label={t('liveRecording')}
          onClick={liveSessionOpen && onReturnToLive ? onReturnToLive : onStartRecord}
        >
          <span className={liveSessionOpen ? 'fab-inner-stop' : 'fab-inner-circle'} />
        </button>
      </div>
    </section>
  );
}
