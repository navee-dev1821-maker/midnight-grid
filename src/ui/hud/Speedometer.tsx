interface SpeedometerProps {
  speedKmh: number;
  boostEnergy: number;
  isBoosting: boolean;
  isDrifting: boolean;
}

export function Speedometer({ speedKmh, boostEnergy, isBoosting, isDrifting }: SpeedometerProps) {
  return (
    <div className="hud-card">
      <div>
        <span className="speed-value">{speedKmh}</span>
        <span className="speed-unit">KM/H</span>
      </div>
      <div className="boost-bar-track">
        <div
          className="boost-bar-fill"
          style={{ width: `${Math.max(0, Math.min(100, boostEnergy))}%` }}
        />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: '0.68rem', color: '#94a3b8' }}>
        <span>{isBoosting ? 'NITRO ACTIVE' : isDrifting ? 'HANDBRAKE' : 'NITRO'}</span>
        <span>{boostEnergy}%</span>
      </div>
    </div>
  );
}
