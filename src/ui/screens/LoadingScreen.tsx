import { useEffect, useState } from 'react';

interface LoadingScreenProps {
  ready: boolean;
}

export function LoadingScreen({ ready }: LoadingScreenProps) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setHidden(true), 420);
    return () => clearTimeout(t);
  }, [ready]);

  if (hidden) return null;

  return (
    <div className={`loading-screen ${ready ? 'fade-out' : ''}`}>
      <h1 className="title-neon" style={{ fontSize: 'clamp(2.2rem, 6vw, 3.6rem)' }}>
        MIDNIGHT GRID
      </h1>
      <p className="subtitle" style={{ marginTop: 8 }}>
        Initializing 3D Circuit &amp; Audio Engine
      </p>
      <div className="loading-bar-track">
        <div className={`loading-bar-fill ${ready ? 'complete' : ''}`} />
      </div>
    </div>
  );
}
