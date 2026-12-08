import { gameStore } from '../../core/GameStore';
import type { GameSettings, QualityTier } from '../../core/types';

interface PauseMenuProps {
  settings: GameSettings;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
}

const QUALITIES: QualityTier[] = ['low', 'medium', 'high'];

export function PauseMenu({ settings, onResume, onRestart, onQuit }: PauseMenuProps) {
  return (
    <div className="overlay-screen">
      <div className="glass-panel">
        <h2 className="title-neon" style={{ fontSize: '2rem' }}>
          PAUSED
        </h2>

        <div className="section-label">Graphics Quality</div>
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

        <div className="section-label">Audio</div>
        <div className="pill-row">
          <button
            type="button"
            className={`pill-btn ${!settings.muted ? 'active' : ''}`}
            onClick={() => gameStore.updateSettings({ muted: !settings.muted })}
          >
            {settings.muted ? 'Muted' : 'Sound On'}
          </button>
        </div>

        <button type="button" className="primary-btn" onClick={onResume}>
          Resume Race
        </button>
        <button type="button" className="secondary-btn" onClick={onRestart}>
          Restart Circuit
        </button>
        <button type="button" className="secondary-btn" onClick={onQuit}>
          Quit to Menu
        </button>
      </div>
    </div>
  );
}
