import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HomeScreen } from '../screens/recordings/HomeScreen';
import { RecordScreen } from '../screens/recorder/RecordScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { SubpageScreen } from '../screens/settings/SubpageScreen';
import { DesktopSidebar } from '../components/desktop/DesktopSidebar';
import { SpotlightContextMenu } from '../components/recordings/SpotlightContextMenu';
import { ModelsSheet } from '../components/overlays/ModelsSheet';
import {
  DeleteRecordingConfirmSheet,
  DiscardConfirmSheet,
  FilterSheet,
  RecordMoreSheet,
  RenameSheet,
  SelectSheet,
  UpgradeSheet,
  VoiceAssignSheet,
  VoiceDeleteConfirmSheet,
  VoiceFilterSheet,
} from '../components/overlays/ActionSheets';
import { Toast } from '../components/ui/Toast';
import {
  createTranslator,
  formatDefaultTitle,
  formatMMSS,
  formatShortDate,
} from '../localization/translations';
import {
  loadDeletedRecordings,
  loadProfile,
  loadRecordings,
  loadSettings,
  loadVocab,
  loadVoiceProfiles,
  migrateAskAiHistory,
  saveDeletedRecordings,
  saveProfile,
  saveRecordings,
  saveSettings,
  saveVocab,
  saveVoiceProfiles,
} from '../storage/localStore';
import { deleteAudioClip, deleteVoiceSampleClip, saveAudioClip } from '../storage/audioStore';
import { exportNotulaData } from '../services/exportService';
import { modelRepositoryService } from '../services/contracts';
import { processRecordingSpeakers } from '../services/voiceProfilePipeline';
import type { RecordedAudioResult } from '../services/audioRecorder';
import { useTheme } from '../hooks/useTheme';
import { useToast } from '../hooks/useToast';
import { usePlayback } from '../hooks/usePlayback';
import { useVoiceSamplePlayer } from '../hooks/useVoiceSamplePlayer';
import { useViewportMode } from '../hooks/useViewportMode';
import type {
  ActiveSheetState,
  AudioFormat,
  AudioQuality,
  ContentFilter,
  ExportFormat,
  HomeTab,
  MinutesTemplate,
  NotulaSettings,
  RecordScreenMode,
  RecordingItem,
  RecordingMarker,
  ScreenId,
  SelectOption,
  SortOption,
  SpotlightState,
  SubpageRoute,
  TranscriptSegment,
  UserProfile,
  VoiceProfile,
  VoiceProfileFilter,
} from '../types/notula';

export function NotulaApp() {
  const [settings, setSettings] = useState<NotulaSettings>(() => loadSettings());
  const [recordings, setRecordings] = useState<RecordingItem[]>(() => loadRecordings());
  const [deletedItems, setDeletedItems] = useState<RecordingItem[]>(() => loadDeletedRecordings());
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [voiceProfiles, setVoiceProfiles] = useState<VoiceProfile[]>(() => loadVoiceProfiles());
  const [voiceFilter, setVoiceFilter] = useState<VoiceProfileFilter>('all');
  const [vocab, setVocab] = useState<string[]>(() => loadVocab());

  const viewportMode = useViewportMode();
  const isSplitLayout = viewportMode !== 'mobile';
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [tabletSidebarExpanded, setTabletSidebarExpanded] = useState(false);
  const sidebarCollapsed =
    viewportMode === 'tablet' ? !tabletSidebarExpanded : desktopSidebarCollapsed;

  const [activeScreen, setActiveScreen] = useState<ScreenId>('home');
  const [liveSessionOpen, setLiveSessionOpen] = useState(false);
  const [selectedRecordingId, setSelectedRecordingId] = useState<string | null>(null);
  const [subpageRoute, setSubpageRoute] = useState<SubpageRoute>('profile');
  const [subpageTitle, setSubpageTitle] = useState('');

  const [activeTab, setActiveTab] = useState<HomeTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [contentFilter, setContentFilter] = useState<ContentFilter>('all');
  const [discardSignal, setDiscardSignal] = useState(0);
  const [closeAskAiSignal, setCloseAskAiSignal] = useState(0);
  const [askAiOpen, setAskAiOpen] = useState(false);
  const [liveTitleOverride, setLiveTitleOverride] = useState<string | null>(null);
  const [liveMarkersSnapshot, setLiveMarkersSnapshot] = useState<RecordingMarker[]>([]);
  const [activeDetailMode, setActiveDetailMode] = useState<RecordScreenMode>('saved');

  const [spotlight, setSpotlight] = useState<SpotlightState | null>(null);
  const [sheet, setSheet] = useState<ActiveSheetState | null>(null);

  const shellRef = useRef<HTMLDivElement | null>(null);
  const cardRefsMap = useRef<Map<string, HTMLDivElement>>(new Map());
  const recordingsRef = useRef(recordings);
  recordingsRef.current = recordings;
  const deletedRef = useRef(deletedItems);
  deletedRef.current = deletedItems;
  const voiceProfilesRef = useRef(voiceProfiles);
  voiceProfilesRef.current = voiceProfiles;

  const t = useMemo(() => createTranslator(settings.language), [settings.language]);
  const resolvedTheme = useTheme(settings.appearance);
  const { toast, visible: toastVisible, showToast, dismissToast } = useToast();

  const onMissingAudio = useCallback(() => {
    showToast(t('noAudioFile'));
  }, [showToast, t]);

  const onPlaybackError = useCallback(() => {
    showToast(t('playbackError'));
  }, [showToast, t]);

  const playback = usePlayback({ onMissingAudio, onError: onPlaybackError });
  const voicePlayer = useVoiceSamplePlayer();

  // Stop voice sample playback whenever leaving the Voice Profiles subpage
  useEffect(() => {
    if (activeScreen !== 'subpage' || subpageRoute !== 'voices') {
      voicePlayer.stop();
    }
  }, [activeScreen, subpageRoute, voicePlayer.stop]);

  const selectedRecording = useMemo(() => {
    if (!selectedRecordingId) return null;
    return recordings.find((r) => r.id === selectedRecordingId) ?? null;
  }, [recordings, selectedRecordingId]);

  const tabCounts = useMemo<Record<HomeTab, number>>(() => {
    let recorder = 0;
    let calls = 0;
    for (const item of recordings) {
      if (item.category === 'calls') calls += 1;
      else recorder += 1;
    }
    return { all: recordings.length, recorder, calls };
  }, [recordings]);

  const updateSetting = useCallback(
    <K extends keyof NotulaSettings>(key: K, value: NotulaSettings[K]) => {
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
        saveSettings(next);
        return next;
      });
    },
    []
  );

  const registerCardRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) {
      cardRefsMap.current.set(id, el);
    } else {
      cardRefsMap.current.delete(id);
    }
  }, []);

  const closeSpotlight = useCallback(() => {
    setSpotlight(null);
  }, []);

  const measureCard = useCallback((id: string): SpotlightState['rect'] | null => {
    const shell = shellRef.current;
    const card = cardRefsMap.current.get(id);
    if (!shell || !card || !card.isConnected) return null;
    const shellRect = shell.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    if (!cardRect.width || !cardRect.height) return null;
    return {
      left: cardRect.left - shellRect.left,
      top: cardRect.top - shellRect.top,
      width: cardRect.width,
      height: cardRect.height,
    };
  }, []);

  const handleRequestContextMenu = useCallback(
    (item: RecordingItem) => {
      const rect = measureCard(item.id);
      if (!rect) return;
      setSpotlight({ recordingId: item.id, rect });
    },
    [measureCard]
  );

  useEffect(() => {
    if (!spotlight) return undefined;
    const syncRect = () => {
      const rect = measureCard(spotlight.recordingId);
      if (!rect) {
        setSpotlight(null);
        return;
      }
      setSpotlight((prev) =>
        prev && prev.recordingId === spotlight.recordingId ? { ...prev, rect } : prev
      );
    };

    const raf = window.requestAnimationFrame(syncRect);
    window.addEventListener('resize', syncRect);

    const cardEl = cardRefsMap.current.get(spotlight.recordingId);
    let observer: ResizeObserver | null = null;
    if (cardEl && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncRect);
      observer.observe(cardEl);
    }

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncRect);
      observer?.disconnect();
    };
  }, [spotlight?.recordingId, playback.activeId, measureCard]);

  // Keyboard shortcuts: Esc respects strict overlay priority; Space toggles play/pause when not typing
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (sheet) {
          setSheet(null);
        } else if (spotlight) {
          setSpotlight(null);
        } else if (askAiOpen) {
          setCloseAskAiSignal((n) => n + 1);
        } else if (activeScreen === 'subpage') {
          setActiveScreen('settings');
        } else if (activeScreen === 'settings') {
          setActiveScreen(selectedRecordingId ? 'record' : 'home');
        }
        return;
      }

      if (
        event.key === ' ' &&
        !event.repeat &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        if (sheet || spotlight) return;
        const target = event.target;
        if (target instanceof HTMLElement) {
          if (
            target.isContentEditable ||
            target.closest('input, textarea, select, button, a, [contenteditable="true"], [role="button"]')
          ) {
            return;
          }
        }
        const showingLiveNow =
          activeScreen === 'record' && activeDetailMode === 'live' && liveSessionOpen;
        if (showingLiveNow) return;

        const targetItem =
          selectedRecording ??
          (playback.activeId
            ? recordingsRef.current.find((r) => r.id === playback.activeId) ?? null
            : null);
        if (!targetItem) return;
        event.preventDefault();
        void playback.toggle(targetItem);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    sheet,
    spotlight,
    askAiOpen,
    activeScreen,
    activeDetailMode,
    liveSessionOpen,
    selectedRecording,
    selectedRecordingId,
    playback,
  ]);

  const navigateTo = useCallback(
    (screen: ScreenId) => {
      setSpotlight(null);
      if (!isSplitLayout && screen !== 'home' && !(screen === 'record' && activeDetailMode === 'saved')) {
        playback.stop();
      }
      setActiveScreen(screen);
    },
    [isSplitLayout, playback, activeDetailMode]
  );

  const handleToggleSidebar = useCallback(() => {
    if (viewportMode === 'tablet') {
      setTabletSidebarExpanded((v) => !v);
    } else {
      setDesktopSidebarCollapsed((v) => !v);
    }
  }, [viewportMode]);

  const handleStartLiveRecord = useCallback(() => {
    setSpotlight(null);
    playback.stop();
    voicePlayer.stop();
    setLiveTitleOverride(null);
    setLiveMarkersSnapshot([]);
    setLiveSessionOpen(true);
    setActiveDetailMode('live');
    setActiveScreen('record');
  }, [playback, voicePlayer]);

  const handleReturnToLive = useCallback(() => {
    setSpotlight(null);
    voicePlayer.stop();
    setActiveDetailMode('live');
    setActiveScreen('record');
  }, [voicePlayer]);

  const handleOpenSavedRecording = useCallback(
    (item: RecordingItem) => {
      setSpotlight(null);
      voicePlayer.stop();
      setSelectedRecordingId(item.id);
      setActiveDetailMode('saved');
      setActiveScreen('record');
      if (playback.activeId !== item.id && item.hasAudio) {
        void playback.loadOnly(item);
      }
    },
    [playback, voicePlayer]
  );

  const handleSearchChange = useCallback((query: string) => {
    setSpotlight(null);
    setSearchQuery(query);
  }, []);

  const handleTabChange = useCallback((tab: HomeTab) => {
    setSpotlight(null);
    setActiveTab(tab);
  }, []);

  const handleOpenRename = useCallback((item: RecordingItem) => {
    setSpotlight(null);
    setSheet({ kind: 'rename', recording: item });
  }, []);

  const handleRenameSave = useCallback(
    (id: string, title: string) => {
      if (id === '__live_draft__') {
        setLiveTitleOverride(title);
        showToast(t('renamedToast'));
        return;
      }
      setRecordings((prev) => {
        const next = prev.map((rec) => (rec.id === id ? { ...rec, title } : rec));
        saveRecordings(next);
        return next;
      });
      showToast(t('renamedToast'));
    },
    [showToast, t]
  );

  const handleSoftDelete = useCallback(
    (item: RecordingItem) => {
      setSpotlight(null);
      if (playback.activeId === item.id) {
        playback.stop();
      }

      const currentIdx = recordingsRef.current.findIndex((r) => r.id === item.id);
      if (currentIdx === -1) return;

      const removed: RecordingItem = {
        ...recordingsRef.current[currentIdx],
        deletedAt: Date.now(),
      };

      const nextRecordings = recordingsRef.current.filter((r) => r.id !== item.id);
      const nextDeleted = [removed, ...deletedRef.current.filter((d) => d.id !== removed.id)];

      setRecordings(nextRecordings);
      setDeletedItems(nextDeleted);
      saveRecordings(nextRecordings);
      saveDeletedRecordings(nextDeleted);

      if (selectedRecordingId === item.id) {
        setSelectedRecordingId(null);
        setActiveScreen(liveSessionOpen ? 'record' : 'home');
        if (liveSessionOpen) setActiveDetailMode('live');
      }

      showToast(t('deletedToast'), t('undo'), () => {
        const existsInMain = recordingsRef.current.some((r) => r.id === removed.id);
        if (existsInMain) return;
        const restoredItem = deletedRef.current.find((d) => d.id === removed.id);
        if (!restoredItem) return;

        const restoredClean: RecordingItem = { ...restoredItem, deletedAt: undefined };
        const updatedDeleted = deletedRef.current.filter((d) => d.id !== removed.id);
        const updatedRecordings = [...recordingsRef.current];
        updatedRecordings.splice(Math.min(currentIdx, updatedRecordings.length), 0, restoredClean);

        setDeletedItems(updatedDeleted);
        setRecordings(updatedRecordings);
        saveDeletedRecordings(updatedDeleted);
        saveRecordings(updatedRecordings);
        showToast(t('restoredToast'));
      });
    },
    [playback, selectedRecordingId, showToast, t]
  );

  const handleSaveRecording = useCallback(
    async (
      result: RecordedAudioResult,
      transcript: TranscriptSegment[],
      markers: RecordingMarker[],
      language: string,
      titleOverride: string | null
    ) => {
      const now = new Date();
      const id = `rec-${Date.now()}`;
      try {
        await saveAudioClip(id, result.blob, result.mimeType);
      } catch {
        showToast(t('recSaveError'));
        setLiveSessionOpen(false);
        setActiveScreen('home');
        return;
      }

      migrateAskAiHistory('live-draft', id);

      const newItem: RecordingItem = {
        id,
        title: titleOverride?.trim() || formatDefaultTitle(now),
        date: formatShortDate(now),
        createdAt: now.getTime(),
        durationSec: result.durationSec,
        duration: formatMMSS(result.durationSec),
        category: 'recorder',
        hasAudio: true,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
        waveformPeaks: result.waveformPeaks,
        transcript,
        transcriptLanguage: language === 'Auto-detect' ? undefined : language,
        markers,
        synced: false,
      };

      let finalTranscript = transcript;
      let createdGuestCount = 0;
      if (settings.identifySpeakers && result.blob && result.blob.size > 0) {
        try {
          const speakerResult = await processRecordingSpeakers({
            recording: newItem,
            audioBlob: result.blob,
            mimeType: result.mimeType,
            transcript,
            existingProfiles: voiceProfilesRef.current,
          });
          setVoiceProfiles(speakerResult.nextProfiles);
          saveVoiceProfiles(speakerResult.nextProfiles);
          finalTranscript = speakerResult.attributedTranscript;
          createdGuestCount = speakerResult.createdGuestCount;
        } catch {
          // Keep the recording saved even if speaker profiling fails
        }
      }

      const savedItem: RecordingItem =
        finalTranscript === transcript ? newItem : { ...newItem, transcript: finalTranscript };

      setRecordings((prev) => {
        const next = [savedItem, ...prev];
        saveRecordings(next);
        return next;
      });
      setLiveTitleOverride(null);
      setLiveMarkersSnapshot([]);
      setLiveSessionOpen(false);
      if (isSplitLayout) {
        setSelectedRecordingId(savedItem.id);
        setActiveDetailMode('saved');
        setActiveScreen('record');
      } else {
        setActiveScreen('home');
      }

      if (settings.nameManually && !titleOverride?.trim()) {
        window.setTimeout(() => {
          setSheet({ kind: 'rename', recording: savedItem });
        }, 290);
      } else if (createdGuestCount > 0) {
        showToast(
          createdGuestCount === 1
            ? 'Recording saved · 1 new Guest voice profile'
            : `Recording saved · ${createdGuestCount} new Guest voice profiles`
        );
      } else {
        showToast(t('recSaved'));
      }
    },
    [isSplitLayout, settings.identifySpeakers, settings.nameManually, showToast, t]
  );

  const handleAddSavedMarker = useCallback((recordingId: string, marker: RecordingMarker) => {
    setRecordings((prev) => {
      const next = prev.map((rec) =>
        rec.id === recordingId
          ? { ...rec, markers: [...(rec.markers ?? []), marker].sort((a, b) => a.timeSec - b.timeSec) }
          : rec
      );
      saveRecordings(next);
      return next;
    });
  }, []);

  const handleOpenSelect = useCallback(
    (title: string, options: SelectOption[], value: string, onPick: (val: string) => void) => {
      setSheet({
        kind: 'select',
        selectTitle: title,
        selectOptions: options,
        selectValue: value,
        onSelect: onPick,
      });
    },
    []
  );

  const handleOpenLanguagePicker = useCallback(() => {
    handleOpenSelect(
      t('iSpoken'),
      [
        { value: 'Auto-detect', label: t('vAuto') },
        { value: 'English', label: 'English' },
        { value: 'Bahasa Indonesia', label: 'Bahasa Indonesia' },
        { value: 'Español', label: 'Español' },
        { value: '日本語', label: '日本語' },
      ],
      settings.spokenLanguage,
      (val) => updateSetting('spokenLanguage', val)
    );
  }, [handleOpenSelect, settings.spokenLanguage, t, updateSetting]);

  const handleOpenSubpage = useCallback((route: SubpageRoute, title: string) => {
    setSpotlight(null);
    setSubpageRoute(route);
    setSubpageTitle(title);
    setActiveScreen('subpage');
  }, []);

  const handleSaveProfile = useCallback(
    (next: UserProfile) => {
      setProfile(next);
      saveProfile(next);
      showToast(t('save'));
      setActiveScreen('settings');
    },
    [showToast, t]
  );

  const handleAssignVoiceName = useCallback(
    (profileId: string, rawName: string) => {
      const trimmed = rawName.trim();
      if (!trimmed) return;
      // Only updates the VoiceProfile for FUTURE recordings — existing transcripts are never mutated.
      setVoiceProfiles((prev) => {
        const next = prev.map((vp) =>
          vp.id === profileId ? { ...vp, name: trimmed, status: 'registered' as const } : vp
        );
        saveVoiceProfiles(next);
        return next;
      });
      showToast(`Saved as ${trimmed}`);
    },
    [showToast]
  );

  const handleConfirmDeleteVoiceProfile = useCallback(
    (target: VoiceProfile) => {
      if (voicePlayer.activeId === target.id) {
        voicePlayer.stop();
      }
      setVoiceProfiles((prev) => {
        const next = prev.filter((vp) => vp.id !== target.id);
        saveVoiceProfiles(next);
        return next;
      });
      if (target.sampleAudioId) {
        void deleteVoiceSampleClip(target.sampleAudioId);
      }
      showToast('Voice profile deleted');
    },
    [showToast, voicePlayer]
  );

  const handleUpdateVocab = useCallback((next: string[]) => {
    setVocab(next);
    saveVocab(next);
  }, []);

  const handleSelectTemplate = useCallback(
    (template: MinutesTemplate) => {
      updateSetting('minutesTemplate', template);
    },
    [updateSetting]
  );

  const handleDeleteSynced = useCallback(() => {
    const synced = recordingsRef.current.filter((r) => r.synced);
    if (synced.length === 0) {
      showToast(t('detailNoSynced'));
      return;
    }
    const nextRecordings = recordingsRef.current.filter((r) => !r.synced);
    const nextDeleted = [
      ...synced.map((r) => ({ ...r, deletedAt: Date.now() })),
      ...deletedRef.current,
    ];
    setRecordings(nextRecordings);
    setDeletedItems(nextDeleted);
    saveRecordings(nextRecordings);
    saveDeletedRecordings(nextDeleted);
    showToast(t('deletedToast'));
    setActiveScreen('settings');
  }, [showToast, t]);

  const handleRestoreDeleted = useCallback(
    (id: string) => {
      const target = deletedRef.current.find((d) => d.id === id);
      if (!target) return;
      const nextDeleted = deletedRef.current.filter((d) => d.id !== id);
      const nextRecordings = recordingsRef.current.some((r) => r.id === id)
        ? recordingsRef.current
        : [{ ...target, deletedAt: undefined }, ...recordingsRef.current];
      setDeletedItems(nextDeleted);
      setRecordings(nextRecordings);
      saveDeletedRecordings(nextDeleted);
      saveRecordings(nextRecordings);
      showToast(t('restoredToast'));
    },
    [showToast, t]
  );

  const handlePermanentlyDelete = useCallback(
    (id: string) => {
      const nextDeleted = deletedRef.current.filter((d) => d.id !== id);
      setDeletedItems(nextDeleted);
      saveDeletedRecordings(nextDeleted);
      void deleteAudioClip(id);
      showToast(t('permDeleted'));
    },
    [showToast, t]
  );

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      try {
        await exportNotulaData(format, {
          exportedAt: new Date().toISOString(),
          profile,
          settings,
          recordings: recordingsRef.current,
          recentlyDeleted: deletedRef.current,
        });
        if (format !== 'PDF') {
          showToast(t('exportDone'));
        }
      } catch {
        showToast(t('playbackError'));
      }
    },
    [profile, settings, showToast, t]
  );

  const spotlightItem = useMemo(() => {
    if (!spotlight) return null;
    return recordings.find((r) => r.id === spotlight.recordingId) ?? null;
  }, [recordings, spotlight]);

  const showingLiveInDetail =
    liveSessionOpen && activeScreen === 'record' && activeDetailMode === 'live';
  const showingSavedInDetail =
    activeScreen === 'record' && activeDetailMode === 'saved' && selectedRecording !== null;
  const showingSettingsInDetail = activeScreen === 'settings' || activeScreen === 'subpage';
  const showEmptyDetail =
    isSplitLayout && !showingLiveInDetail && !showingSavedInDetail && !showingSettingsInDetail;

  const homeClass = isSplitLayout
    ? 'is-active'
    : activeScreen === 'home'
      ? 'is-active'
      : 'is-under';
  const settingsClass =
    activeScreen === 'settings'
      ? 'is-active'
      : activeScreen === 'subpage'
        ? 'is-under'
        : 'is-off-right';
  const subpageClass = activeScreen === 'subpage' ? 'is-active' : 'is-off-right';
  const liveRecordClass = showingLiveInDetail ? 'is-active' : 'is-off-right';
  const savedRecordClass = showingSavedInDetail ? 'is-active' : 'is-off-right';

  const isSavedPlaybackActive =
    selectedRecording !== null && playback.activeId === selectedRecording.id;
  const moreSheetMode: RecordScreenMode = showingLiveInDetail ? 'live' : 'saved';

  return (
    <div className="viewport">
      <div
        className={`app-shell mode-${viewportMode}${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}`}
        id="app-shell"
        ref={shellRef}
      >
        <DesktopSidebar
          collapsed={sidebarCollapsed}
          activeTab={activeTab}
          settingsActive={showingSettingsInDetail}
          counts={tabCounts}
          t={t}
          onToggleCollapse={handleToggleSidebar}
          onOpenSettings={() => navigateTo('settings')}
          onSelectTab={(tab) => {
            handleTabChange(tab);
            if (showingSettingsInDetail) {
              setActiveScreen(selectedRecording ? 'record' : liveSessionOpen ? 'record' : 'home');
            }
          }}
        />

        <HomeScreen
          className={homeClass}
          recordings={recordings}
          activeTab={activeTab}
          searchQuery={searchQuery}
          sortBy={sortBy}
          contentFilter={contentFilter}
          activePlaybackId={playback.activeId}
          isPlaying={playback.isPlaying}
          currentTime={playback.currentTime}
          playbackDuration={playback.duration}
          heldRecordingId={spotlight?.recordingId ?? null}
          isSplitLayout={isSplitLayout}
          selectedRecordingId={selectedRecordingId}
          liveSessionOpen={liveSessionOpen}
          showingLiveInDetail={showingLiveInDetail}
          t={t}
          onSearchChange={handleSearchChange}
          onTabChange={handleTabChange}
          onOpenFilter={() => setSheet({ kind: 'filter' })}
          onOpenSettings={() => navigateTo('settings')}
          onStartRecord={handleStartLiveRecord}
          onReturnToLive={handleReturnToLive}
          onOpenRecording={handleOpenSavedRecording}
          onTogglePlay={(item) => void playback.toggle(item)}
          onRequestContextMenu={handleRequestContextMenu}
          onScrollList={closeSpotlight}
          registerCardRef={registerCardRef}
        />

        {/* On < 768px .dt-detail-pane is display: contents so mobile layer stack stays 100% identical.
            On >= 768px it becomes column 3, containing Settings, Subpages, Live/Saved RecordScreen,
            morphing Transcript, and Ask AI without ever remounting across resize/rotate. */}
        <div className="dt-detail-pane">
          {showEmptyDetail ? (
            <div className="dt-empty-detail" role="status">
              <p className="dt-empty-text">{t('selectRecordingEmpty')}</p>
            </div>
          ) : null}

          <SettingsScreen
            className={settingsClass}
            settings={settings}
            t={t}
            onBack={() =>
              navigateTo(
                isSplitLayout && (selectedRecording || liveSessionOpen) ? 'record' : 'home'
              )
            }
            onUpdateSetting={updateSetting}
            onOpenSelect={handleOpenSelect}
            onOpenModels={() => setSheet({ kind: 'models' })}
            onOpenUpgrade={() => setSheet({ kind: 'upgrade' })}
            onOpenSubpage={handleOpenSubpage}
          />

          <SubpageScreen
            className={subpageClass}
            route={subpageRoute}
            title={subpageTitle}
            settings={settings}
            profile={profile}
            voiceProfiles={voiceProfiles}
            voiceFilter={voiceFilter}
            voicePlayer={voicePlayer}
            vocab={vocab}
            recordings={recordings}
            deletedItems={deletedItems}
            t={t}
            onBack={() => navigateTo('settings')}
            onSaveProfile={handleSaveProfile}
            onOpenUpgrade={() => setSheet({ kind: 'upgrade' })}
            onOpenVoiceFilter={() => setSheet({ kind: 'voice-filter' })}
            onAssignVoiceName={(vp) => setSheet({ kind: 'voice-assign', voiceProfile: vp })}
            onDeleteVoiceProfile={(vp) => setSheet({ kind: 'voice-delete-confirm', voiceProfile: vp })}
            onUpdateVocab={handleUpdateVocab}
            onSelectTemplate={handleSelectTemplate}
            onDeleteSynced={handleDeleteSynced}
            onRestoreDeleted={handleRestoreDeleted}
            onPermanentlyDelete={handlePermanentlyDelete}
            onExport={handleExport}
            onToggleOptOut={() => updateSetting('optOutAITraining', !settings.optOutAITraining)}
          />

          {/* Persistent Live Recording session — stays mounted (isActive=liveSessionOpen) even when
              user selects another recording in the list on tablet/desktop or resizes/rotates. */}
          <RecordScreen
            screenId="screen-record-live"
            className={liveRecordClass}
            isActive={liveSessionOpen}
            isHidden={liveSessionOpen && !showingLiveInDetail}
            isSplitLayout={isSplitLayout}
            mode="live"
            savedRecording={null}
            liveTitleOverride={liveTitleOverride}
            format={settings.format}
            quality={settings.quality}
            spokenLanguage={settings.spokenLanguage}
            identifySpeakers={settings.identifySpeakers}
            consentReminder={settings.consentReminder}
            theme={resolvedTheme}
            isPlaybackPlaying={false}
            playbackTimeSec={0}
            playbackDurationSec={0}
            t={t}
            onConsentNotice={() => showToast(t('consentToast'))}
            onMarkerAdded={(timeLabel) => showToast(t('markerAdded', { time: timeLabel }))}
            onNotice={(msg) => showToast(msg)}
            onCancel={() => {
              setLiveSessionOpen(false);
              setLiveTitleOverride(null);
              setLiveMarkersSnapshot([]);
              if (isSplitLayout && selectedRecording) {
                setActiveDetailMode('saved');
                setActiveScreen('record');
              } else {
                navigateTo('home');
              }
            }}
            onRequestDiscard={() => setSheet({ kind: 'discard-recording' })}
            onSaveRecording={handleSaveRecording}
            onAddSavedMarker={handleAddSavedMarker}
            onToggleSavedPlay={(item) => void playback.toggle(item)}
            onSeekSaved={(item, sec) => void playback.seek(item, sec)}
            onOpenMore={(liveMks) => {
              setLiveMarkersSnapshot(liveMks);
              setSheet({ kind: 'record-more' });
            }}
            onOpenLanguagePicker={handleOpenLanguagePicker}
            onLiveMarkersSync={setLiveMarkersSnapshot}
            onAskAiOpenChange={(isOpen) => {
              if (showingLiveInDetail) setAskAiOpen(isOpen);
            }}
            closeAskAiSignal={showingLiveInDetail ? closeAskAiSignal : 0}
            discardSignal={discardSignal}
          />

          {/* Saved recording detail view (reuses the exact same RecordScreen component) */}
          <RecordScreen
            screenId="screen-record"
            className={savedRecordClass}
            isActive={showingSavedInDetail}
            isSplitLayout={isSplitLayout}
            mode="saved"
            savedRecording={selectedRecording}
            liveTitleOverride={null}
            format={settings.format}
            quality={settings.quality}
            spokenLanguage={settings.spokenLanguage}
            identifySpeakers={settings.identifySpeakers}
            consentReminder={settings.consentReminder}
            theme={resolvedTheme}
            isPlaybackPlaying={isSavedPlaybackActive && playback.isPlaying}
            playbackTimeSec={isSavedPlaybackActive ? playback.currentTime : 0}
            playbackDurationSec={
              isSavedPlaybackActive ? playback.duration : selectedRecording?.durationSec ?? 0
            }
            t={t}
            onConsentNotice={() => showToast(t('consentToast'))}
            onMarkerAdded={(timeLabel) => showToast(t('markerAdded', { time: timeLabel }))}
            onNotice={(msg) => showToast(msg)}
            onCancel={() => {
              if (isSplitLayout) {
                setSelectedRecordingId(null);
              }
              navigateTo('home');
            }}
            onRequestDiscard={() => setSheet({ kind: 'discard-recording' })}
            onSaveRecording={handleSaveRecording}
            onAddSavedMarker={handleAddSavedMarker}
            onToggleSavedPlay={(item) => void playback.toggle(item)}
            onSeekSaved={(item, sec) => void playback.seek(item, sec)}
            onOpenMore={() => {
              setSheet({ kind: 'record-more' });
            }}
            onOpenLanguagePicker={handleOpenLanguagePicker}
            onAskAiOpenChange={(isOpen) => {
              if (showingSavedInDetail) setAskAiOpen(isOpen);
            }}
            closeAskAiSignal={showingSavedInDetail ? closeAskAiSignal : 0}
            discardSignal={0}
          />
        </div>

        <SpotlightContextMenu
          spotlight={spotlight}
          item={spotlightItem}
          shellRef={shellRef}
          isPlaying={spotlightItem ? playback.activeId === spotlightItem.id && playback.isPlaying : false}
          isActivePlayback={spotlightItem ? playback.activeId === spotlightItem.id : false}
          currentTime={spotlightItem && playback.activeId === spotlightItem.id ? playback.currentTime : 0}
          playbackDuration={spotlightItem && playback.activeId === spotlightItem.id ? playback.duration : 0}
          editLabel={t('edit')}
          deleteLabel={t('del')}
          onClose={closeSpotlight}
          onEdit={handleOpenRename}
          onDelete={handleSoftDelete}
          onTogglePlay={(item) => void playback.toggle(item)}
        />

        <ModelsSheet
          open={sheet?.kind === 'models'}
          chatModelId={settings.chatModelId}
          voiceModelId={settings.voiceModelId}
          t={t}
          onClose={() => setSheet(null)}
          onSelectChatModel={(id) => updateSetting('chatModelId', id)}
          onSelectVoiceModel={(id) => updateSetting('voiceModelId', id)}
          onDownloadUnavailable={() => {
            if (!modelRepositoryService.available) {
              showToast(t('downloadUnavailable'));
            }
          }}
        />

        <SelectSheet
          open={sheet?.kind === 'select'}
          title={sheet?.selectTitle ?? ''}
          options={sheet?.selectOptions ?? []}
          selectedValue={sheet?.selectValue ?? ''}
          onSelect={(val) => sheet?.onSelect?.(val)}
          onClose={() => setSheet(null)}
        />

        <RenameSheet
          open={sheet?.kind === 'rename'}
          recording={sheet?.recording ?? null}
          t={t}
          onSave={handleRenameSave}
          onClose={() => setSheet(null)}
        />

        <FilterSheet
          open={sheet?.kind === 'filter'}
          sortBy={sortBy}
          contentFilter={contentFilter}
          t={t}
          onSortChange={setSortBy}
          onContentFilterChange={setContentFilter}
          onReset={() => {
            setSortBy('newest');
            setContentFilter('all');
          }}
          onClose={() => setSheet(null)}
        />

        <RecordMoreSheet
          open={sheet?.kind === 'record-more'}
          mode={moreSheetMode}
          quality={settings.quality}
          format={settings.format}
          spokenLanguage={settings.spokenLanguage}
          identifySpeakers={settings.identifySpeakers}
          consentReminder={settings.consentReminder}
          markers={moreSheetMode === 'live' ? liveMarkersSnapshot : selectedRecording?.markers ?? []}
          t={t}
          onEdit={() => {
            if (moreSheetMode === 'saved' && selectedRecording) {
              handleOpenRename(selectedRecording);
            } else {
              const virtualLive: RecordingItem = {
                id: '__live_draft__',
                title: liveTitleOverride || t('liveRecording'),
                date: formatShortDate(new Date()),
                createdAt: Date.now(),
                durationSec: 0,
                duration: '00:00',
                category: 'recorder',
              };
              setSheet({ kind: 'rename', recording: virtualLive });
            }
          }}
          onDelete={() => {
            if (moreSheetMode === 'live') {
              setSheet({ kind: 'discard-recording' });
            } else if (selectedRecording) {
              setSheet({ kind: 'delete-recording-confirm', recording: selectedRecording });
            }
          }}
          onOpenQuality={() =>
            handleOpenSelect(
              t('iQuality'),
              [
                { value: 'Standard', label: t('vStd') },
                { value: 'High', label: settings.isPro ? t('vHigh') : `${t('vHigh')} (Pro)` },
                { value: 'Lossless', label: settings.isPro ? t('vLoss') : `${t('vLoss')} (Pro)` },
              ],
              settings.quality,
              (val) => {
                if (!settings.isPro && (val === 'High' || val === 'Lossless')) {
                  setSheet({ kind: 'upgrade' });
                  return;
                }
                updateSetting('quality', val as AudioQuality);
              }
            )
          }
          onOpenFormat={() =>
            handleOpenSelect(
              t('iFormat'),
              [
                { value: 'M4A', label: 'M4A' },
                { value: 'WAV', label: 'WAV' },
                { value: 'MP3', label: 'MP3' },
              ],
              settings.format,
              (val) => updateSetting('format', val as AudioFormat)
            )
          }
          onOpenLanguage={handleOpenLanguagePicker}
          onToggleSpeakers={() => updateSetting('identifySpeakers', !settings.identifySpeakers)}
          onToggleConsent={() => updateSetting('consentReminder', !settings.consentReminder)}
          onJumpToMarker={
            moreSheetMode === 'saved' && selectedRecording
              ? (sec) => void playback.seek(selectedRecording, sec)
              : undefined
          }
          onClose={() => setSheet(null)}
        />

        <UpgradeSheet
          open={sheet?.kind === 'upgrade'}
          t={t}
          onClose={() => setSheet(null)}
        />

        <DiscardConfirmSheet
          open={sheet?.kind === 'discard-recording'}
          t={t}
          onDiscard={() => setDiscardSignal((n) => n + 1)}
          onClose={() => setSheet(null)}
        />

        <DeleteRecordingConfirmSheet
          open={sheet?.kind === 'delete-recording-confirm'}
          recording={sheet?.recording ?? null}
          t={t}
          onConfirm={handleSoftDelete}
          onClose={() => setSheet(null)}
        />

        <VoiceAssignSheet
          open={sheet?.kind === 'voice-assign'}
          profile={sheet?.voiceProfile ?? null}
          onSave={handleAssignVoiceName}
          onClose={() => setSheet(null)}
        />

        <VoiceDeleteConfirmSheet
          open={sheet?.kind === 'voice-delete-confirm'}
          profile={sheet?.voiceProfile ?? null}
          onConfirm={handleConfirmDeleteVoiceProfile}
          onClose={() => setSheet(null)}
        />

        <VoiceFilterSheet
          open={sheet?.kind === 'voice-filter'}
          filter={voiceFilter}
          onChange={setVoiceFilter}
          onClose={() => setSheet(null)}
        />

        <Toast toast={toast} visible={toastVisible} onDismiss={dismissToast} />
      </div>
    </div>
  );
}
