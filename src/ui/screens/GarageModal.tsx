import { useState } from 'react';
import { CAR_CATALOG } from '../../core/constants';
import { gameStore } from '../../core/GameStore';
import type { PlayerProfile } from '../../core/types';

interface GarageModalProps {
  profile: PlayerProfile;
  onPreviewCar: (carId: string) => void;
  onClose: () => void;
}

export function GarageModal({ profile, onPreviewCar, onClose }: GarageModalProps) {
  const [viewedId, setViewedId] = useState(profile.selectedCarId);
  const selectedCar = CAR_CATALOG.find((c) => c.id === viewedId) ?? CAR_CATALOG[0];
  const isUnlocked = profile.unlockedCarIds.includes(selectedCar.id);
  const isEquipped = profile.selectedCarId === selectedCar.id;
  const canAfford = profile.credits >= selectedCar.cost;

  const handleSelectCard = (carId: string) => {
    setViewedId(carId);
    onPreviewCar(carId);
  };

  const handleAction = () => {
    if (gameStore.selectOrUnlockCar(selectedCar.id)) {
      onPreviewCar(selectedCar.id);
    }
  };

  return (
    <div className="garage-overlay">
      <div className="garage-header">
        <div>
          <h2 className="title-neon" style={{ fontSize: '1.8rem' }}>
            3D GARAGE
          </h2>
          <p className="subtitle">Inspect, Unlock &amp; Equip Hypercars</p>
        </div>
        <div className="career-badge">
          <span style={{ color: '#facc15' }}>{profile.credits} CR</span>
          <span>LVL {profile.level}</span>
        </div>
      </div>

      <div className="garage-footer">
        <div className="glass-panel" style={{ maxWidth: 680 }}>
          <div className="car-grid">
            {CAR_CATALOG.map((car) => {
              const unlocked = profile.unlockedCarIds.includes(car.id);
              const equipped = profile.selectedCarId === car.id;
              return (
                <button
                  key={car.id}
                  type="button"
                  className={`track-card ${viewedId === car.id ? 'active' : ''}`}
                  onClick={() => handleSelectCard(car.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 style={{ color: car.color }}>{car.name}</h4>
                    <span style={{ fontSize: '0.68rem', color: equipped ? '#00f0ff' : unlocked ? '#22c55e' : '#facc15' }}>
                      {equipped ? 'EQUIPPED' : unlocked ? 'OWNED' : `${car.cost} CR`}
                    </span>
                  </div>
                  <p>{car.subtitle}</p>
                </button>
              );
            })}
          </div>

          <div className="stat-bars">
            <StatBar label="TOP SPEED" value={Math.round(selectedCar.speedMult * 85)} />
            <StatBar label="ACCEL" value={Math.round(selectedCar.accelMult * 82)} />
            <StatBar label="HANDLING" value={Math.round(selectedCar.handlingMult * 82)} />
            <StatBar label="NITRO" value={Math.round(selectedCar.nitroMult * 80)} />
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button
              type="button"
              className="primary-btn"
              style={{ marginTop: 0, flex: 2, opacity: !isUnlocked && !canAfford ? 0.5 : 1 }}
              disabled={isEquipped || (!isUnlocked && !canAfford)}
              onClick={handleAction}
            >
              {isEquipped
                ? 'Equipped'
                : isUnlocked
                  ? 'Equip Vehicle'
                  : canAfford
                    ? `Unlock (${selectedCar.cost} CR)`
                    : `Need ${selectedCar.cost} CR`}
            </button>
            <button
              type="button"
              className="secondary-btn"
              style={{ marginTop: 0, flex: 1 }}
              onClick={onClose}
            >
              Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: '#94a3b8' }}>
        <span>{label}</span>
        <span>{Math.min(100, value)}</span>
      </div>
      <div className="boost-bar-track" style={{ width: '100%', marginTop: 4 }}>
        <div className="boost-bar-fill" style={{ width: `${Math.min(100, value)}%` }} />
      </div>
    </div>
  );
}
