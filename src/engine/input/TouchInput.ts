import type { InputState } from '../../core/types';
import { clamp } from '../../utils/math';

class TouchInputBridge {
  private state: InputState = {
    throttle: 0,
    brake: 0,
    steer: 0,
    drift: false,
    boost: false,
  };
  private active = false;

  setSteer(steer: number): void {
    this.state.steer = clamp(steer, -1, 1);
    this.active = true;
  }

  setThrottle(throttle: number): void {
    this.state.throttle = clamp(throttle, 0, 1);
    this.active = true;
  }

  setBrake(brake: number): void {
    this.state.brake = clamp(brake, 0, 1);
    this.active = true;
  }

  setDrift(drift: boolean): void {
    this.state.drift = drift;
    this.active = true;
  }

  setBoost(boost: boolean): void {
    this.state.boost = boost;
    this.active = true;
  }

  reset(): void {
    this.state.throttle = 0;
    this.state.brake = 0;
    this.state.steer = 0;
    this.state.drift = false;
    this.state.boost = false;
    this.active = false;
  }

  isActive(): boolean {
    return this.active;
  }

  read(): InputState {
    return { ...this.state };
  }
}

export const touchInputBridge = new TouchInputBridge();
