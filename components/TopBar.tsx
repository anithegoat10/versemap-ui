import type { Dispatch, SetStateAction } from 'react';

const PIN_CATEGORIES = [
  { id: 'ALL', label: 'All Categories', color: '#f59e0b' },
  { id: 'LYRIC_MENTION', label: 'Lyric Mention', color: '#3b82f6' },
  { id: 'ALBUM_COVER', label: 'Album Cover', color: '#ec4899' },
  { id: 'HISTORIC_VENUE', label: 'Historic Venue', color: '#10b981' },
  { id: 'TRIBUTE_MURAL', label: 'Tribute / Mural', color: '#a855f7' },
];

interface TopBarProps {
  isMobile: boolean;
  isDrawerOpen: boolean;
  loading: boolean;
  filteredCount: number;
  totalCount: number;
  placeSearch: string;
  setPlaceSearch: Dispatch<SetStateAction<string>>;
  handleFlyToPlaceResults: () => void;
  artistOptions: string[];
  selectedArtist: string;
  setSelectedArtist: Dispatch<SetStateAction<string>>;
  selectedCategory: string;
  setSelectedCategory: Dispatch<SetStateAction<string>>;
}

export default function TopBar({
  isMobile,
  isDrawerOpen,
  loading,
  filteredCount,
  totalCount,
  placeSearch,
  setPlaceSearch,
  handleFlyToPlaceResults,
  artistOptions,
  selectedArtist,
  setSelectedArtist,
  selectedCategory,
  setSelectedCategory,
}: TopBarProps) {
  return (
    <div
      style={{
        position: 'absolute',
        top: 16,
        left: 16,
        right: isDrawerOpen && !isMobile ? 416 : 16,
        zIndex: 10,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 10,
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgba(15, 15, 20, 0.88)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: 12,
        padding: isMobile ? '10px 12px' : '12px 16px',
        transition: 'right 0.25s ease',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: '-0.02em', color: '#fff' }}>
          🎸 VerseMap
        </div>
        <span
          style={{
            fontSize: 12,
            padding: '4px 10px',
            borderRadius: 999,
            backgroundColor: 'rgba(255,255,255,0.08)',
            color: '#a1a1aa',
          }}
        >
          {loading ? 'Loading pins...' : `${filteredCount} / ${totalCount} Pins`}
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            backgroundColor: '#18181b',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: 8,
            padding: '3px 6px 3px 10px',
            gap: 6,
          }}
        >
          <input
            type="text"
            value={placeSearch}
            placeholder="Search city, street, or venue..."
            onChange={function (e) {
              setPlaceSearch(e.target.value);
            }}
            onKeyDown={function (e) {
              if (e.key === 'Enter') {
                handleFlyToPlaceResults();
              }
            }}
            style={{
              backgroundColor: 'transparent',
              border: 'none',
              outline: 'none',
              color: '#f4f4f5',
              fontSize: 12,
              width: isMobile ? 140 : 185,
            }}
          />
          {placeSearch !== '' && (
            <button
              onClick={function () {
                setPlaceSearch('');
              }}
              title="Clear search"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#a1a1aa',
                cursor: 'pointer',
                fontSize: 12,
                padding: '2px 4px',
              }}
            >
              ✕
            </button>
          )}
          <button
            onClick={handleFlyToPlaceResults}
            title="Fly to matching locations"
            style={{
              backgroundColor: 'rgba(245, 158, 11, 0.2)',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              color: '#fde68a',
              borderRadius: 6,
              padding: '4px 8px',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Fly
          </button>
        </div>

        <select
          value={selectedArtist}
          onChange={function (e) {
            setSelectedArtist(e.target.value);
          }}
          style={{
            backgroundColor: '#18181b',
            color: '#f4f4f5',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: 8,
            padding: '7px 12px',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          {artistOptions.map(function (artist) {
            return (
              <option key={artist} value={artist}>
                {artist === 'ALL' ? 'All Artists' : artist}
              </option>
            );
          })}
        </select>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {PIN_CATEGORIES.map(function (cat) {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={function () {
                  setSelectedCategory(cat.id);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: isMobile ? '5px 9px' : '6px 11px',
                  borderRadius: 8,
                  fontSize: isMobile ? 11 : 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: isActive
                    ? `1px solid ${cat.color}`
                    : '1px solid rgba(255,255,255,0.1)',
                  backgroundColor: isActive ? 'rgba(255,255,255,0.14)' : '#18181b',
                  color: isActive ? '#ffffff' : '#a1a1aa',
                  transition: 'all 0.15s ease',
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    backgroundColor: cat.color,
                  }}
                />
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
