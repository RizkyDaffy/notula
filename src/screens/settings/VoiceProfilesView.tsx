import React, { useMemo, useState } from 'react';
import {
  PauseIcon,
  PlayIcon,
  TrashIcon,
  VolumeIcon,
} from '../../design-system/icons/NotulaIcons';
import { SearchFilterBar } from '../../components/ui/SearchFilterBar';
import {
  formatShortDuration,
  formatVoiceProfileDate,
} from '../../services/voiceProfilePipeline';
import type { VoiceSamplePlayerController } from '../../hooks/useVoiceSamplePlayer';
import type { VoiceProfile, VoiceProfileFilter } from '../../types/notula';

interface VoiceProfilesViewProps {
  profiles: VoiceProfile[];
  filter: VoiceProfileFilter;
  player: VoiceSamplePlayerController;
  onOpenFilter: () => void;
  onAssignName: (profile: VoiceProfile) => void;
  onDeleteProfile: (profile: VoiceProfile) => void;
}

function getProfileInitials(name: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function getMeetingCountLabel(count: number): string {
  const safe = Math.max(1, count);
  return `${safe} ${safe === 1 ? 'meeting' : 'meetings'}`;
}

function WaveformPlayer({
  profile,
  player,
}: {
  profile: VoiceProfile;
  player: VoiceSamplePlayerController;
}) {
  const isActive = player.activeId === profile.id;
  const isPlaying = isActive && player.isPlaying;
  const isLoading = player.loadingId === profile.id;
  const hasError = player.errorId === profile.id;

  const totalSec = Math.max(
    1,
    isActive && player.duration > 0 ? player.duration : profile.sampleDurationSec || 1
  );
  const progress = isActive ? Math.max(0, Math.min(1, player.currentTime / totalSec)) : 0;

  const bars =
    profile.waveformPeaks && profile.waveformPeaks.length > 0
      ? profile.waveformPeaks
      : Array.from({ length: 18 }, () => 0.28);

  const handleWaveSeek = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    void player.seek(profile, ratio * totalSec);
  };

  return (
    <>
      <div className="vp-player">
        <button
          type="button"
          className={`vp-play-btn${isPlaying ? ' is-playing' : ''}`}
          aria-label={isPlaying ? 'Pause audio sample' : 'Play audio sample'}
          disabled={isLoading}
          onClick={() => void player.toggle(profile)}
        >
          {isLoading ? (
            <span className="vp-spinner" aria-hidden="true" />
          ) : isPlaying ? (
            <PauseIcon size={12} />
          ) : (
            <PlayIcon size={12} />
          )}
        </button>

        <div
          className="vp-wave"
          role="slider"
          aria-label="Audio sample position"
          aria-valuemin={0}
          aria-valuemax={Math.round(totalSec)}
          aria-valuenow={Math.round(isActive ? player.currentTime : 0)}
          tabIndex={0}
          onPointerDown={handleWaveSeek}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              void player.seek(profile, (isActive ? player.currentTime : 0) + 2);
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault();
              void player.seek(profile, (isActive ? player.currentTime : 0) - 2);
            }
          }}
        >
          {bars.map((peak, index) => {
            const barRatio = bars.length > 1 ? index / (bars.length - 1) : 0;
            const isPlayed = isActive && progress > 0 && barRatio <= progress;
            const heightPx = Math.round(5 + Math.max(0.12, Math.min(1, peak)) * 17);
            return (
              <span
                key={index}
                className={`vp-wave-bar${isPlayed ? ' is-played' : ''}`}
                style={{ height: `${heightPx}px` }}
                aria-hidden="true"
              />
            );
          })}
        </div>

        <span className="vp-duration">
          {formatShortDuration(isActive && isPlaying ? player.currentTime : totalSec)}
        </span>
      </div>

      {hasError ? (
        <div className="vp-audio-error" role="alert">
          Audio sample unavailable or cannot be played.
        </div>
      ) : null}
    </>
  );
}

export function VoiceProfilesView({
  profiles,
  filter,
  player,
  onOpenFilter,
  onAssignName,
  onDeleteProfile,
}: VoiceProfilesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const { unregistered, registered, totalMatches } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matchesQuery = (p: VoiceProfile) => {
      if (!q) return true;
      const guestLabel = `guest #${p.guestCode} (id)`;
      return (
        guestLabel.includes(q) ||
        p.guestCode.toLowerCase().includes(q) ||
        (p.name ? p.name.toLowerCase().includes(q) : false) ||
        p.meetingTitle.toLowerCase().includes(q)
      );
    };

    const filtered = profiles.filter(matchesQuery);
    const unreg =
      filter === 'registered' ? [] : filtered.filter((p) => p.status === 'unregistered');
    const reg =
      filter === 'unregistered' ? [] : filtered.filter((p) => p.status === 'registered');

    return {
      unregistered: unreg,
      registered: reg,
      totalMatches: unreg.length + reg.length,
    };
  }, [profiles, searchQuery, filter]);

  const isFiltered = filter !== 'all';

  return (
    <div className="vp-container">
      <p className="vp-intro">Review and name speakers.</p>

      <SearchFilterBar
        value={searchQuery}
        placeholder="Cari voice..."
        searchAriaLabel="Cari voice"
        filterAriaLabel="Filter voice profiles"
        isFiltered={isFiltered}
        onChange={setSearchQuery}
        onOpenFilter={onOpenFilter}
      />

      {profiles.length === 0 ? (
        <div className="vp-state-card">
          <h3 className="vp-state-title">No voice profiles yet</h3>
          <p className="vp-state-desc">
            Unrecognized speakers from new recordings will appear here automatically as Guest
            profiles.
          </p>
        </div>
      ) : totalMatches === 0 ? (
        <div className="vp-state-card">
          <h3 className="vp-state-title">No matching voices</h3>
          <p className="vp-state-desc">
            Try a different search term or adjust the filter.
          </p>
        </div>
      ) : (
        <>
          {unregistered.length > 0 ? (
            <section className="vp-section" aria-label="Needs Identification">
              <h2 className="vp-section-title">Needs Identification</h2>
              <p className="vp-section-sub">Assign a name to attribute future transcripts</p>

              <div className="vp-card">
                {unregistered.map((profile) => {
                  const guestLabel = `Guest #${profile.guestCode} (ID)`;
                  const dateLabel = formatVoiceProfileDate(profile.lastSeenAt);
                  return (
                    <div key={profile.id} className="vp-item">
                      <div className="vp-item-head">
                        <div className="vp-avatar is-guest" aria-hidden="true">
                          <VolumeIcon size={19} strokeWidth={1.85} />
                        </div>
                        <div className="vp-meta">
                          <div className="vp-title-row">
                            <span className="vp-name">{guestLabel}</span>
                            <span className="vp-badge is-unregistered">Unregistered</span>
                          </div>
                          <div className="vp-subline">
                            {`${profile.meetingTitle} · ${dateLabel}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="vp-trash-btn"
                          aria-label={`Delete ${guestLabel}`}
                          onClick={() => onDeleteProfile(profile)}
                        >
                          <TrashIcon size={18} strokeWidth={1.75} />
                        </button>
                      </div>

                      <WaveformPlayer profile={profile} player={player} />

                      <button
                        type="button"
                        className="vp-action-btn is-assign"
                        onClick={() => onAssignName(profile)}
                      >
                        Assign name
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {registered.length > 0 ? (
            <section className="vp-section" aria-label="Registered Voice Profiles">
              <h2 className="vp-section-title">Registered Voice Profiles</h2>
              <p className="vp-section-sub">Automatically recognized in meetings</p>

              <div className="vp-card">
                {registered.map((profile) => {
                  const displayName = profile.name || `Guest #${profile.guestCode} (ID)`;
                  const dateLabel = formatVoiceProfileDate(profile.lastSeenAt);
                  return (
                    <div key={profile.id} className="vp-item">
                      <div className="vp-item-head">
                        <div className="vp-avatar is-named" aria-hidden="true">
                          {getProfileInitials(displayName)}
                        </div>
                        <div className="vp-meta">
                          <div className="vp-title-row">
                            <span className="vp-name">{displayName}</span>
                            <span className="vp-badge is-named">Named</span>
                          </div>
                          <div className="vp-subline">
                            {`${getMeetingCountLabel(profile.meetingCount)} · ${dateLabel}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="vp-trash-btn"
                          aria-label={`Delete ${displayName}`}
                          onClick={() => onDeleteProfile(profile)}
                        >
                          <TrashIcon size={18} strokeWidth={1.75} />
                        </button>
                      </div>

                      <WaveformPlayer profile={profile} player={player} />

                      <button
                        type="button"
                        className="vp-action-btn is-rename"
                        onClick={() => onAssignName(profile)}
                      >
                        Rename
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
