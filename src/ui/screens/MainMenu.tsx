import { CAR_CATALOG, TRACKS } from '../../core/constants';
import { gameStore } from '../../core/GameStore';
import { loadBestLap, xpForNextLevel } from '../../core/Storage';
import type {
  AIDifficulty,
  GameMode,
  GameSettings,
  PlayerProfile,
  QualityTier,
  TrackId,
} from '../../core/types';
import { formatTime } from '../../utils/math';

interface MainMenuProps {
  selectedTrack: TrackId;
  selectedMode: GameMode;
  settings: GameSettings;
  profile: PlayerProfile;
  onSelectTrack: (trackId: TrackId) => void;
  onSelectMode: (mode: GameMode) => void;
  onOpenGarage: () => void;
  onStart: () => void;
}

const QUALITIES: QualityTier[] = ['low', 'medium', 'high'];
const DIFFICULTIES: AIDifficulty[] = ['easy', 'medium', 'hard'];
const MODES: Array<{ id: GameMode; label: string }> = [
  { id: 'quick-race', label: 'Quick Race' },
  { id: 'time-trial', label: 'Time Trial' },
  { id: 'championship', label: 'Championship' },
];

export function MainMenu({
  selectedTrack,
  selectedMode,
  settings,
  profile,
  onSelectTrack,
  onSelectMode,
  onOpenGarage,
  onStart,
}: MainMenuProps) {
  const bestLap = loadBestLap(selectedTrack);
  const currentCar = CAR_CATALOG.find((c) => c.id === profile.selectedCarId) ?? CAR_CATALOG[0];
  const nextXp = xpForNextLevel(profile.level);

  return (
    <div className="overlay-screen">
      <div className="glass-panel menu-animate">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h1 className="title-neon">MIDNIGHT GRID</h1>
            <p className="subtitle">Futuristic 3D Arcade Racing</p>
          </div>
          <div className="career-badge">
            <span style={{ color: '#facc15' }}>{profile.credits} CR</span>
            <span>LVL {profile.level}</span>
            <span style={{ color: '#94a3b8', fontSize: '0.68rem' }}>
              {profile.xp}/{nextXp} XP
            </span>
          </div>
        </div>

        <div className="section-label">Game Mode</div>
        <div className="pill-row">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`pill-btn ${selectedMode === m.id ? 'active' : ''}`}
              onClick={() => onSelectMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="section-label">
          {selectedMode === 'championship' ? 'Championship Series (3 Circuits)' : 'Select Circuit'}
        </div>
        <div className="track-grid-3">
          {(Object.keys(TRACKS) as TrackId[]).map((id) => {
            const meta = TRACKS[id];
            const isSelected = selectedMode === 'championship' || selectedTrack === id;
            return (
              <button
                key={id}
                type="button"
                className={`track-card ${isSelected ? 'active' : ''}`}
                disabled={selectedMode === 'championship'}
                onClick={() => onSelectTrack(id)}
              >
                <h4 style={{ color: meta.accentColor }}>{meta.name}</h4>
                <p>{meta.subtitle}</p>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <div className="section-label">AI Difficulty</div>
            <div className="pill-row">
              {DIFFICULTIES.map((diff) => (
                <button
                  key={diff}
                  type="button"
                  className={`pill-btn ${settings.aiDifficulty === diff ? 'active' : ''}`}
                  onClick={() => gameStore.updateSettings({ aiDifficulty: diff })}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="section-label">Graphics</div>
            <div className="pill-row">
              {QUALITIES.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  className={`pill-btn ${settings.quality === tier ? 'active' : ''}`}
                  onClick={() => gameStore.updateSettings({ quality: tier })}
                >
                  {tier}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, gap: 10 }}>
          <div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
            Car: <strong style={{ color: currentCar.color }}>{currentCar.name}</strong>
            {bestLap !== null && (
              <span style={{ color: '#facc15', marginLeft: 12 }}>
                Best: {formatTime(bestLap)}
              </span>
            )}
          </div>
          <button
            type="button"
            className="pill-btn"
            style={{ flex: 'none' }}
            onClick={() => gameStore.updateSettings({ muted: !settings.muted })}
          >
            {settings.muted ? 'Audio: Muted' : 'Audio: On'}
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <button
            type="button"
            className="secondary-btn"
            style={{ marginTop: 0, flex: 1, borderColor: 'rgba(168, 85, 247, 0.55)', color: '#e9d5ff' }}
            onClick={onOpenGarage}
          >
            3D Garage
          </button>
          <button
            type="button"
            className="primary-btn"
            style={{ marginTop: 0, flex: 2 }}
            onClick={onStart}
          >
            {selectedMode === 'championship'
              ? 'Start Championship'
              : selectedMode === 'time-trial'
                ? 'Start Time Trial'
                : 'Launch Race'}
          </button>
        </div>

        <div className="controls-hint">
          <strong>Desktop:</strong> WASD / Arrows Drive · Space Handbrake · Shift Nitro · C Camera · R Reset
          <br />
          <strong>Mobile:</strong> Touch Steer + Brake / Handbrake / Nitro (Auto-throttle enabled)
        </div>
      </div>
    </div>
  );
}
