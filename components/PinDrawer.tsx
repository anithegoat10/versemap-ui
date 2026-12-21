import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { getCategoryColor, resolvePinTrack } from '../lib/pinData';
import { buildGoogleMapsUrl } from '../lib/routing';
import type { NormalizedPin } from '../lib/types';

function getSurvivalBadge(siteStatus: string, businessStatus: string) {
  const combined = `${siteStatus} ${businessStatus}`.toUpperCase();
  if (combined.includes('OPERATIONAL') || combined.includes('INTACT_PUBLIC')) {
    return {
      label: 'Intact & Open',
      subtext: siteStatus || businessStatus || 'OPERATIONAL',
      bg: 'rgba(16, 185, 129, 0.15)',
      border: '#10b981',
      text: '#34d399',
      dot: '#10b981',
    };
  }
  if (
    combined.includes('LANDMARK') ||
    combined.includes('FACADE') ||
    combined.includes('PRIVATE')
  ) {
    return {
      label: 'Facade Only / Landmark',
      subtext: siteStatus || businessStatus || 'LANDMARK_OR_PUBLIC',
      bg: 'rgba(245, 158, 11, 0.15)',
      border: '#f59e0b',
      text: '#fbbf24',
      dot: '#f59e0b',
    };
  }
  return {
    label: 'Ghost Site / Plaque Only',
    subtext: siteStatus || businessStatus || 'HISTORIC_SITE',
    bg: 'rgba(239, 68, 68, 0.15)',
    border: '#ef4444',
    text: '#f87171',
    dot: '#ef4444',
  };
}

interface PinDrawerProps {
  isMobile: boolean;
  selectedPin: NormalizedPin | null;
  setSelectedPin: Dispatch<SetStateAction<NormalizedPin | null>>;
  brokenImageIds: Record<string, boolean>;
  setBrokenImageIds: Dispatch<SetStateAction<Record<string, boolean>>>;
  isSelectedPinInTour: boolean;
  handleToggleTourStop: (pin: NormalizedPin) => void;
}

export default function PinDrawer({
  isMobile,
  selectedPin,
  setSelectedPin,
  brokenImageIds,
  setBrokenImageIds,
  isSelectedPinInTour,
  handleToggleTourStop,
}: PinDrawerProps) {
  const audioRef = useRef(null as HTMLAudioElement | null);

  const [audioLoading, setAudioLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null as string | null);
  const [audioTrackName, setAudioTrackName] = useState('');
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);

  useEffect(
    function () {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      setIsPlayingPreview(false);
      setAudioProgress(0);
      setAudioCurrentTime(0);

      if (!selectedPin) {
        setAudioUrl(null);
        setAudioTrackName('');
        setAudioLoading(false);
        return;
      }

      const target = resolvePinTrack(selectedPin);
      setAudioTrackName(`${target.song} • ${target.artist}`);
      setAudioUrl(selectedPin.audio_preview_url || null);
    },
    [selectedPin]
  );

  const handleToggleAudio = function () {
    if (!audioUrl) return;

    const seekOffset = selectedPin?.previewSeekSeconds ?? 0;

    if (!audioRef.current) {
      const audio = new window.Audio(audioUrl);
      audioRef.current = audio;

      audio.onloadedmetadata = function () {
        if (0 < seekOffset && seekOffset < (audio.duration || 30) - 5) {
          audio.currentTime = seekOffset;
        }
      };

      audio.ontimeupdate = function () {
        const duration = audio.duration || 30;
        setAudioCurrentTime(Math.floor(audio.currentTime));
        setAudioProgress(Math.min(100, (audio.currentTime / duration) * 100));
      };

      audio.onended = function () {
        setIsPlayingPreview(false);
        setAudioProgress(0);
        setAudioCurrentTime(0);
      };

      audio.onerror = function () {
        setIsPlayingPreview(false);
      };
    }

    if (isPlayingPreview) {
      audioRef.current.pause();
      setIsPlayingPreview(false);
    } else {
      audioRef.current
        .play()
        .then(function () {
          setIsPlayingPreview(true);
        })
        .catch(function () {
          setIsPlayingPreview(false);
        });
    }
  };

  const buildExactVerseUrl = function (pin: NormalizedPin) {
    const query = `${pin.artist} ${pin.songOrAlbum} official audio`;
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  };

  const formatTime = function (secs: number) {
    const clamped = Math.max(0, Math.min(30, secs));
    return `0:${clamped < 10 ? `0${clamped}` : clamped}`;
  };

  // Stay mounted with no pin selected so the effect above still stops the audio.
  if (!selectedPin) return null;

  return (
    <aside
      style={{
        position: 'absolute',
        top: isMobile ? 'auto' : 0,
        bottom: 0,
        right: 0,
        left: isMobile ? 0 : 'auto',
        width: isMobile ? '100%' : 400,
        maxWidth: isMobile ? '100vw' : '92vw',
        height: isMobile ? '60vh' : '100vh',
        zIndex: 30,
        backgroundColor: '#121216',
        borderLeft: isMobile ? 'none' : '1px solid rgba(255,255,255,0.12)',
        borderTop: isMobile ? '1px solid rgba(255,255,255,0.18)' : 'none',
        borderRadius: isMobile ? '18px 18px 0 0' : 0,
        boxShadow: isMobile
          ? '0 -12px 30px rgba(0,0,0,0.75)'
          : '-12px 0 30px rgba(0,0,0,0.7)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: isMobile ? '16px 20px 24px 20px' : 24,
        overflowY: 'auto',
      }}
    >
      <div>
        {isMobile && (
          <div
            style={{
              width: 42,
              height: 4,
              backgroundColor: 'rgba(255,255,255,0.2)',
              borderRadius: 999,
              margin: '0 auto 14px auto',
            }}
          />
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              padding: '4px 10px',
              borderRadius: 6,
              backgroundColor: 'rgba(255,255,255,0.08)',
              color: getCategoryColor(selectedPin.category),
              border: `1px solid ${getCategoryColor(selectedPin.category)}`,
            }}
          >
            {selectedPin.category.replace('_', ' ')}
          </span>

          <button
            onClick={function () {
              setSelectedPin(null);
            }}
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: 'none',
              color: '#e4e4e7',
              width: 30,
              height: 30,
              borderRadius: 8,
              cursor: 'pointer',
              fontSize: 16,
            }}
          >
            ✕
          </button>
        </div>

        <h2
          style={{
            fontSize: isMobile ? 20 : 22,
            fontWeight: 800,
            marginTop: 14,
            marginBottom: 6,
            lineHeight: 1.25,
          }}
        >
          {selectedPin.title}
        </h2>
        <div style={{ fontSize: 15, fontWeight: 600, color: '#a1a1aa', marginBottom: 16 }}>
          {selectedPin.artist}
          {selectedPin.songOrAlbum ? ` • ${selectedPin.songOrAlbum}` : ''}
          {selectedPin.releaseYear ? ` (${selectedPin.releaseYear})` : ''}
        </div>

        {selectedPin.image_url && !brokenImageIds[String(selectedPin.id)] && (
          <div
            style={{
              marginBottom: 18,
              borderRadius: 10,
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.12)',
              backgroundColor: '#18181c',
            }}
          >
            <img
              src={selectedPin.image_url.replace('100x100bb', '600x600bb')}
              alt={selectedPin.title}
              onError={function () {
                setBrokenImageIds(function (prev) {
                  const next = { ...prev };
                  next[String(selectedPin.id)] = true;
                  return next;
                });
              }}
              style={{
                width: '100%',
                height: selectedPin.category === 'ALBUM_COVER' ? 240 : 185,
                objectFit: 'cover',
                display: 'block',
              }}
            />
            <div
              style={{
                padding: '7px 12px',
                fontSize: 11,
                color: '#a1a1aa',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>
                {selectedPin.category === 'ALBUM_COVER'
                  ? '📸 Official Album Cover Sleeve'
                  : selectedPin.category === 'TRIBUTE_MURAL'
                  ? '🎨 Tribute & Landmark Photo'
                  : selectedPin.category === 'HISTORIC_VENUE'
                  ? '🏛️ Historic Venue & Site Photo'
                  : '🎵 Associated Album & Era Artwork'}
              </span>
              <span>{selectedPin.artist}</span>
            </div>
          </div>
        )}

        {function () {
          const badge = getSurvivalBadge(selectedPin.siteStatus, selectedPin.businessStatus);
          return (
            <div
              style={{
                backgroundColor: badge.bg,
                border: `1px solid ${badge.border}`,
                borderRadius: 10,
                padding: '12px 14px',
                marginBottom: 18,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: '#a1a1aa',
                  marginBottom: 4,
                }}
              >
                Then vs. Now Survival Status
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontWeight: 700,
                  fontSize: 14,
                  color: badge.text,
                }}
              >
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    backgroundColor: badge.dot,
                  }}
                />
                {badge.label}
              </div>
              <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 4 }}>
                Verified Status: {badge.subtext}
              </div>
            </div>
          );
        }()}

        <div style={{ marginBottom: 20 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: '#71717a',
              marginBottom: 8,
            }}
          >
            Origin & Historical Lore
          </div>
          <div
            style={{
              backgroundColor: '#18181c',
              borderLeft: `3px solid ${getCategoryColor(selectedPin.category)}`,
              padding: '14px 16px',
              borderRadius: '0 8px 8px 0',
              fontSize: 14,
              lineHeight: 1.6,
              color: '#e4e4e7',
            }}
          >
            {selectedPin.lyricOrContext}
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#18181c',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 10,
            padding: 14,
            marginBottom: 18,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: '#a1a1aa',
              }}
            >
              🎵 30s Hook Preview
            </span>
            <span style={{ fontSize: 10, color: '#34d399', fontWeight: 600 }}>
              {audioLoading
                ? 'Loading...'
                : audioUrl
                ? '✓ Audio Ready'
                : 'Use Full Track Link Below'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              onClick={handleToggleAudio}
              disabled={audioLoading || !audioUrl}
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                border: 'none',
                backgroundColor: audioLoading || !audioUrl ? '#27272a' : '#f59e0b',
                color: audioLoading || !audioUrl ? '#71717a' : '#09090b',
                fontWeight: 800,
                cursor: audioLoading || !audioUrl ? 'not-allowed' : 'pointer',
                fontSize: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {audioLoading ? '•••' : isPlayingPreview ? '❚❚' : '▶'}
            </button>

            {selectedPin.image_url && !brokenImageIds[String(selectedPin.id)] && (
              <img
                src={selectedPin.image_url}
                alt="Album Art"
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 6,
                  objectFit: 'cover',
                  flexShrink: 0,
                  border: '1px solid rgba(255,255,255,0.1)',
                }}
              />
            )}

            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#f4f4f5',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {audioLoading ? 'Locating track...' : audioTrackName}
              </div>
              <div
                style={{
                  width: '100%',
                  height: 6,
                  backgroundColor: '#27272a',
                  borderRadius: 999,
                  marginTop: 6,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${audioProgress}%`,
                    height: '100%',
                    backgroundColor: '#f59e0b',
                    transition: 'width 0.2s linear',
                  }}
                />
              </div>
            </div>

            <span style={{ fontSize: 11, color: '#71717a', flexShrink: 0 }}>
              {isPlayingPreview || 0 < audioCurrentTime
                ? `${formatTime(audioCurrentTime)} / 0:30`
                : '0:30'}
            </span>
          </div>

          {selectedPin.exactVerseTimestamp && (
            <div
              style={{
                marginTop: 12,
                paddingTop: 10,
                borderTop: '1px solid rgba(255,255,255,0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                fontSize: 11,
              }}
            >
              <span style={{ color: '#d4d4d8' }}>
                🎯 Iconic Moment: <strong>{selectedPin.exactVerseTimestamp}</strong>
              </span>
              <a
                href={buildExactVerseUrl(selectedPin)}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#fbbf24',
                  textDecoration: 'none',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                Full Track ↗
              </a>
            </div>
          )}
        </div>

        <div style={{ fontSize: 12, color: '#71717a', marginBottom: 18 }}>
          <div>
            Coordinates: {selectedPin.lat.toFixed(5)}, {selectedPin.lng.toFixed(5)}
          </div>
          {selectedPin.rawQuery && (
            <div style={{ marginTop: 4 }}>Location: {selectedPin.rawQuery}</div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button
          onClick={function () {
            handleToggleTourStop(selectedPin);
          }}
          style={{
            width: '100%',
            textAlign: 'center',
            backgroundColor: isSelectedPinInTour
              ? 'rgba(239, 68, 68, 0.16)'
              : '#f59e0b',
            color: isSelectedPinInTour ? '#f87171' : '#09090b',
            border: isSelectedPinInTour
              ? '1px solid rgba(239, 68, 68, 0.5)'
              : 'none',
            fontWeight: 800,
            fontSize: 14,
            padding: '13px 16px',
            borderRadius: 10,
            cursor: 'pointer',
            boxShadow: isSelectedPinInTour
              ? 'none'
              : '0 4px 14px rgba(245, 158, 11, 0.35)',
            transition: 'all 0.15s ease',
          }}
        >
          {isSelectedPinInTour ? '❌ Remove from Tour Bus' : '➕ Add to Tour Bus'}
        </button>

        <a
          href={buildGoogleMapsUrl(selectedPin)}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'block',
            textAlign: 'center',
            backgroundColor: '#2563eb',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 14,
            padding: '13px 16px',
            borderRadius: 10,
            textDecoration: 'none',
            boxShadow: '0 4px 14px rgba(37, 99, 235, 0.4)',
          }}
        >
          📍 Open in Google Maps ↗
        </a>
      </div>
    </aside>
  );
}
