import { useEffect } from 'react';
import { touchInputBridge } from '../../engine/input/TouchInput';

interface MobileControlsProps {
  visible: boolean;
}

export function MobileControls({ visible }: MobileControlsProps) {
  useEffect(() => {
    if (!visible) {
      touchInputBridge.reset();
    }
    return () => touchInputBridge.reset();
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="mobile-controls">
      <div className="touch-steer-pad">
        <button
          type="button"
          className="touch-btn"
          onPointerDown={() => touchInputBridge.setSteer(-1)}
          onPointerUp={() => touchInputBridge.setSteer(0)}
          onPointerCancel={() => touchInputBridge.setSteer(0)}
          onPointerLeave={() => touchInputBridge.setSteer(0)}
        >
          ◀
        </button>
        <button
          type="button"
          className="touch-btn"
          onPointerDown={() => touchInputBridge.setSteer(1)}
          onPointerUp={() => touchInputBridge.setSteer(0)}
          onPointerCancel={() => touchInputBridge.setSteer(0)}
          onPointerLeave={() => touchInputBridge.setSteer(0)}
        >
          ▶
        </button>
      </div>

      <div className="touch-action-pad">
        <button
          type="button"
          className="touch-btn"
          onPointerDown={() => touchInputBridge.setBrake(1)}
          onPointerUp={() => touchInputBridge.setBrake(0)}
          onPointerCancel={() => touchInputBridge.setBrake(0)}
        >
          BRAKE
        </button>
        <button
          type="button"
          className="touch-btn"
          onPointerDown={() => touchInputBridge.setDrift(true)}
          onPointerUp={() => touchInputBridge.setDrift(false)}
          onPointerCancel={() => touchInputBridge.setDrift(false)}
        >
          H-BRAKE
        </button>
        <button
          type="button"
          className="touch-btn boost"
          onPointerDown={() => touchInputBridge.setBoost(true)}
          onPointerUp={() => touchInputBridge.setBoost(false)}
          onPointerCancel={() => touchInputBridge.setBoost(false)}
        >
          NITRO
        </button>
      </div>
    </div>
  );
}
