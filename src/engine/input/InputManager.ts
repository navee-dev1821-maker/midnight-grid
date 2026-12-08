import type { EventBus } from '../../core/EventBus';
import type { InputState } from '../../core/types';
import { clamp, damp } from '../../utils/math';
import { KeyboardInput } from './KeyboardInput';
import { touchInputBridge } from './TouchInput';

export class InputManager {
  private keyboard: KeyboardInput;
  private smoothedSteer = 0;

  constructor(bus: EventBus) {
    this.keyboard = new KeyboardInput(bus);
  }

  getInput(dt: number, autoAccelerateTouch: boolean): InputState {
    const kb = this.keyboard.read();
    const touch = touchInputBridge.read();
    const useTouch = touchInputBridge.isActive();

    const rawSteer = clamp(kb.steer + touch.steer, -1, 1);
    this.smoothedSteer = damp(this.smoothedSteer, rawSteer, 14, dt);

    const throttle = Math.max(
      kb.throttle,
      touch.throttle,
      useTouch && autoAccelerateTouch && touch.brake === 0 ? 1 : 0,
    );

    return {
      throttle,
      brake: Math.max(kb.brake, touch.brake),
      steer: Math.abs(this.smoothedSteer) < 0.01 ? 0 : this.smoothedSteer,
      drift: kb.drift || touch.drift,
      boost: kb.boost || touch.boost,
    };
  }

  dispose(): void {
    this.keyboard.dispose();
  }
}
