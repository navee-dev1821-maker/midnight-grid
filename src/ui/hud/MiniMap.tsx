import { useMemo } from 'react';
import type { RacerTelemetry, TrackId } from '../../core/types';
import { TrackSpline } from '../../engine/world/TrackSpline';

interface MiniMapProps {
  trackId: TrackId;
  racers: RacerTelemetry[];
}

export function MiniMap({ trackId, racers }: MiniMapProps) {
  const { pathD, bounds } = useMemo(() => {
    const spline = new TrackSpline(trackId);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    const pts = spline.samples.filter((_, idx) => idx % 8 === 0).map((s) => {
      minX = Math.min(minX, s.point.x);
      maxX = Math.max(maxX, s.point.x);
      minZ = Math.min(minZ, s.point.z);
      maxZ = Math.max(maxZ, s.point.z);
      return s.point;
    });

    const pad = 25;
    const width = maxX - minX + pad * 2;
    const height = maxZ - minZ + pad * 2;
    const toSvg = (x: number, z: number) => ({
      sx: ((x - minX + pad) / width) * 100,
      sy: ((z - minZ + pad) / height) * 100,
    });

    const d = pts
      .map((p, idx) => {
        const { sx, sy } = toSvg(p.x, p.z);
        return `${idx === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ') + ' Z';

    return {
      pathD: d,
      bounds: { minX, minZ, width, height, pad, spline },
    };
  }, [trackId]);

  return (
    <div className="hud-card" style={{ padding: 8, width: 112, height: 112 }}>
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <path d={pathD} fill="none" stroke="rgba(0,240,255,0.45)" strokeWidth="4" />
        {racers.map((r) => {
          const sample = bounds.spline.sampleAt(r.trackT);
          const sx = ((sample.point.x - bounds.minX + bounds.pad) / bounds.width) * 100;
          const sy = ((sample.point.z - bounds.minZ + bounds.pad) / bounds.height) * 100;
          return (
            <circle
              key={r.id}
              cx={sx}
              cy={sy}
              r={r.isPlayer ? 4.5 : 3.2}
              fill={r.color}
              stroke="#050714"
              strokeWidth="1.2"
            />
          );
        })}
      </svg>
    </div>
  );
}
