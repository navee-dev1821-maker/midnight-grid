import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { gameStore } from './core/GameStore';
import type { GameMode, TrackId } from './core/types';
import { GameEngine } from './engine/GameEngine';
import { MobileControls } from './ui/controls/MobileControls';
import { GameCanvas } from './ui/GameCanvas';
import { RaceHUD } from './ui/hud/RaceHUD';
import { GarageModal } from './ui/screens/GarageModal';
import { LoadingScreen } from './ui/screens/LoadingScreen';
import { MainMenu } from './ui/screens/MainMenu';
import { PauseMenu } from './ui/screens/PauseMenu';
import { RaceResults } from './ui/screens/RaceResults';

export function App() {
  const engineRef = useRef<GameEngine | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const telemetry = useSyncExternalStore(gameStore.subscribeTelemetry, gameStore.getTelemetry);
  const settings = useSyncExternalStore(gameStore.subscribeSettings, gameStore.getSettings);
  const profile = useSyncExternalStore(gameStore.subscribeProfile, gameStore.getProfile);

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }, []);

  const showMobileControls =
    (telemetry.phase === 'racing' || telemetry.phase === 'countdown') &&
    (settings.touchControlsMode === 'always' ||
      (settings.touchControlsMode === 'auto' && isTouchDevice));

  const onEngineReady = useCallback((engine: GameEngine) => {
    engineRef.current = engine;
    setEngineReady(true);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  const handleSelectTrack = (trackId: TrackId) => {
    gameStore.setTrackId(trackId);
  };

  const handleSelectMode = (mode: GameMode) => {
    gameStore.setMode(mode);
  };

  const handleStart = () => {
    engineRef.current?.bus.emit('race:start', {
      trackId: telemetry.trackId,
      mode: telemetry.mode,
    });
  };

  const handleOpenGarage = () => {
    engineRef.current?.bus.emit('garage:open', {});
  };

  const handleCloseGarage = () => {
    engineRef.current?.bus.emit('garage:close', {});
  };

  const handlePreviewCar = (carId: string) => {
    engineRef.current?.bus.emit('garage:preview-car', { carId });
  };

  const handleNextRound = () => {
    engineRef.current?.bus.emit('championship:next-round', {});
  };

  const handlePause = () => {
    engineRef.current?.bus.emit('race:pause', {});
  };

  const handleResume = () => {
    engineRef.current?.bus.emit('race:resume', {});
  };

  const handleRestart = () => {
    engineRef.current?.bus.emit('race:restart', {});
  };

  const handleQuit = () => {
    engineRef.current?.bus.emit('race:quit', {});
  };

  const handleToggleCamera = () => {
    engineRef.current?.bus.emit('camera:toggle', {});
  };

  return (
    <div className="app-root">
      <GameCanvas onEngineReady={onEngineReady} />
      <LoadingScreen ready={engineReady} />

      {(telemetry.phase === 'countdown' || telemetry.phase === 'racing') && (
        <RaceHUD
          telemetry={telemetry}
          onPause={handlePause}
          onToggleCamera={handleToggleCamera}
          onToggleFullscreen={handleToggleFullscreen}
        />
      )}

      <MobileControls visible={showMobileControls} />

      {telemetry.phase === 'menu' && (
        <MainMenu
          selectedTrack={telemetry.trackId}
          selectedMode={telemetry.mode}
          settings={settings}
          profile={profile}
          onSelectTrack={handleSelectTrack}
          onSelectMode={handleSelectMode}
          onOpenGarage={handleOpenGarage}
          onStart={handleStart}
        />
      )}

      {telemetry.phase === 'garage' && (
        <GarageModal
          profile={profile}
          onPreviewCar={handlePreviewCar}
          onClose={handleCloseGarage}
        />
      )}

      {telemetry.phase === 'paused' && (
        <PauseMenu
          settings={settings}
          onResume={handleResume}
          onRestart={handleRestart}
          onQuit={handleQuit}
        />
      )}

      {telemetry.phase === 'finished' && (
        <RaceResults
          telemetry={telemetry}
          onNextRound={handleNextRound}
          onRestart={handleRestart}
          onQuit={handleQuit}
        />
      )}
    </div>
  );
}
export default App;
