import { formatTime } from '../../utils/math';

interface LapCounterProps {
  rank: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  lapTimeMs: number;
  bestLapMs: number | null;
}

function formatRank(rank: number): string {
  if (rank === 1) return '1ST';
  if (rank === 2) return '2ND';
  if (rank === 3) return '3RD';
  return `${rank}TH`;
}

export function LapCounter({
  rank,
  totalRacers,
  lap,
  totalLaps,
  lapTimeMs,
  bestLapMs,
}: LapCounterProps) {
  return (
    <div className="hud-card" style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
      <div>
        <div style={{ fontSize: '0.66rem', color: '#94a3b8', letterSpacing: '0.12em' }}>POS</div>
        <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#00f0ff' }}>
          {formatRank(rank)}
          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>/{totalRacers}</span>
        </div>
      </div>
      <div>
        <div style={{ fontSize: '0.66rem', color: '#94a3b8', letterSpacing: '0.12em' }}>LAP</div>
        <div style={{ fontSize: '1.35rem', fontWeight: 900 }}>
          {lap}
          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>/{totalLaps}</span>
        </div>
      </div>
      <div>
        <div style={{ fontSize: '0.66rem', color: '#94a3b8', letterSpacing: '0.12em' }}>TIME</div>
        <div style={{ fontSize: '1rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
          {formatTime(lapTimeMs)}
        </div>
        {bestLapMs !== null && (
          <div style={{ fontSize: '0.68rem', color: '#facc15', fontVariantNumeric: 'tabular-nums' }}>
            BEST {formatTime(bestLapMs)}
          </div>
        )}
      </div>
    </div>
  );
}
