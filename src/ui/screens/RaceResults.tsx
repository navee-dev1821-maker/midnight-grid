import type { TelemetrySnapshot } from '../../core/types';
import { formatTime } from '../../utils/math';

interface RaceResultsProps {
  telemetry: TelemetrySnapshot;
  onNextRound: () => void;
  onRestart: () => void;
  onQuit: () => void;
}

export function RaceResults({ telemetry, onNextRound, onRestart, onQuit }: RaceResultsProps) {
  const { championship, lastReward, mode } = telemetry;
  const hasNextRound =
    championship.active && championship.roundIndex < championship.tracks.length - 1;

  return (
    <div className="overlay-screen">
      <div className="glass-panel menu-animate">
        <h2 className="title-neon" style={{ fontSize: '2rem' }}>
          {championship.active && !hasNextRound
            ? 'CHAMPIONSHIP COMPLETE'
            : mode === 'time-trial'
              ? 'TIME TRIAL COMPLETE'
              : 'RACE COMPLETE'}
        </h2>
        <p className="subtitle">
          {mode === 'time-trial'
            ? 'Solo Circuit Run'
            : `Finished #${telemetry.rank} of ${telemetry.totalRacers}`}
          {championship.active && ` · Round ${championship.roundIndex + 1}/${championship.tracks.length}`}
        </p>

        <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div className="hud-card">
            <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>TOTAL TIME</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: 4 }}>
              {formatTime(telemetry.totalTimeMs)}
            </div>
          </div>
          <div className="hud-card">
            <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>BEST LAP</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#facc15', marginTop: 4 }}>
              {telemetry.bestLapMs ? formatTime(telemetry.bestLapMs) : '--:--.--'}
            </div>
          </div>
        </div>

        {lastReward && (
          <div
            className="hud-card"
            style={{
              marginTop: 10,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderColor: 'rgba(250, 204, 21, 0.45)',
            }}
          >
            <div>
              <span style={{ color: '#facc15', fontWeight: 800 }}>+{lastReward.creditsEarned} CR</span>
              <span style={{ color: '#38bdf8', fontWeight: 800, marginLeft: 14 }}>
                +{lastReward.xpEarned} XP
              </span>
            </div>
            {lastReward.leveledUp && (
              <span style={{ color: '#a855f7', fontWeight: 900, fontSize: '0.82rem' }}>
                LEVEL UP! LVL {lastReward.newLevel}
              </span>
            )}
          </div>
        )}

        <div className="section-label">
          {championship.active ? 'Round & Championship Points' : 'Standings'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {telemetry.racers.map((r) => (
            <div
              key={r.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '7px 12px',
                borderRadius: 8,
                background: r.isPlayer ? 'rgba(0, 240, 255, 0.14)' : 'rgba(15, 23, 42, 0.65)',
                border: r.isPlayer ? '1px solid rgba(0, 240, 255, 0.5)' : '1px solid transparent',
                fontSize: '0.84rem',
                fontWeight: r.isPlayer ? 800 : 600,
              }}
            >
              <span>
                #{r.rank} · <span style={{ color: r.color }}>{r.name}</span>
              </span>
              <span>
                {r.finished ? formatTime(r.finishTimeMs) : 'RACING'}
                {championship.active && (
                  <span style={{ color: '#facc15', marginLeft: 10 }}>
                    {championship.pointsByRacer[r.id] ?? 0} PTS
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>

        {hasNextRound ? (
          <button type="button" className="primary-btn" onClick={onNextRound}>
            Next Championship Round
          </button>
        ) : (
          <button type="button" className="primary-btn" onClick={onRestart}>
            Race Again
          </button>
        )}
        <button type="button" className="secondary-btn" onClick={onQuit}>
          Main Menu
        </button>
      </div>
    </div>
  );
}
