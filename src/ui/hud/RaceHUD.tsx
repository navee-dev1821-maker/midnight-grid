import type { TelemetrySnapshot } from '../../core/types';
import { LapCounter } from './LapCounter';
import { MiniMap } from './MiniMap';
import { Speedometer } from './Speedometer';

interface RaceHUDProps {
  telemetry: TelemetrySnapshot;
  onPause: () => void;
  onToggleCamera: () => void;
  onToggleFullscreen: () => void;
}

export function RaceHUD({ telemetry, onPause, onToggleCamera, onToggleFullscreen }: RaceHUDProps) {
  return (
    <div className="hud-layer">
      {telemetry.isBoosting && <div className="nitro-vignette" />}

      <div className="hud-top">
        <LapCounter
          rank={telemetry.rank}
          totalRacers={telemetry.totalRacers}
          lap={telemetry.lap}
          totalLaps={telemetry.totalLaps}
          lapTimeMs={telemetry.lapTimeMs}
          bestLapMs={telemetry.bestLapMs}
        />

        <div className="hud-actions">
          <div className="hud-card" style={{ padding: '6px 10px', fontSize: '0.72rem', color: '#38bdf8' }}>
            {telemetry.fps} FPS
          </div>
          {document.fullscreenEnabled && (
            <button type="button" className="hud-icon-btn" onClick={onToggleFullscreen}>
              FULL
            </button>
          )}
          <button type="button" className="hud-icon-btn" onClick={onToggleCamera}>
            CAM
          </button>
          <button type="button" className="hud-icon-btn" onClick={onPause}>
            PAUSE
          </button>
        </div>
      </div>

      {telemetry.phase === 'countdown' && (
        <div className="countdown-banner">
          {telemetry.countdownValue > 0 ? telemetry.countdownValue : 'GO!'}
        </div>
      )}

      {telemetry.wrongWay && telemetry.phase === 'racing' && (
        <div className="wrong-way-banner">WRONG WAY</div>
      )}

      <div className="hud-bottom">
        <MiniMap trackId={telemetry.trackId} racers={telemetry.racers} />
        <Speedometer
          speedKmh={telemetry.speedKmh}
          boostEnergy={telemetry.boostEnergy}
          isBoosting={telemetry.isBoosting}
          isDrifting={telemetry.isDrifting}
        />
      </div>
    </div>
  );
}
