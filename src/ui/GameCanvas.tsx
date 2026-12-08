import { useEffect, useRef } from 'react';
import { GameEngine } from '../engine/GameEngine';

interface GameCanvasProps {
  onEngineReady: (engine: GameEngine) => void;
}

export function GameCanvas({ onEngineReady }: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const engine = new GameEngine(el);
    onEngineReady(engine);

    return () => {
      engine.dispose();
    };
  }, [onEngineReady]);

  return <div ref={containerRef} className="game-canvas-container" />;
}
