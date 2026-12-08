import type { CarSpec } from '../../core/types';
import { AssetManager } from '../AssetManager';
import { VehicleBase } from './VehicleBase';

export class PlayerVehicle extends VehicleBase {
  readonly spec?: CarSpec;

  constructor(assets: AssetManager, spec?: CarSpec) {
    super('player', spec?.name ?? 'APEX-01', spec?.color ?? '#00f0ff', true, assets);
    this.spec = spec;
  }
}
