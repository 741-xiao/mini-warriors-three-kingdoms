import type { BattleEventBus } from '../engine/battle/events';
import { soundEngine, SoundEngine } from './soundEngine';

function computeWorldPan(x: number, worldWidth: number): number {
  if (worldWidth <= 0) return 0;
  const normalized = (x / worldWidth) * 2 - 1;
  return Math.max(-0.85, Math.min(0.85, normalized));
}

/**
 * Decouples BattleEngine from Web Audio by subscribing to BattleEventBus.
 * Returns a teardown function that unregisters all audio listeners.
 */
export function attachBattleAudio(
  bus: BattleEventBus,
  audio: SoundEngine = soundEngine,
  worldWidth = 1800
): () => void {
  const unsubs = [
    bus.on('battle:start', () => {
      audio.playWarDrum();
    }),
    bus.on('unit:attack', (evt) => {
      const pan = computeWorldPan(evt.x, worldWidth);
      if (evt.kind === 'melee') {
        audio.playClash(pan);
      } else if (evt.kind === 'arrow' || evt.kind === 'magic' || evt.kind === 'snipe') {
        audio.playArrow(pan);
      }
    }),
    bus.on('hero:skill', (evt) => {
      audio.playSkill(computeWorldPan(evt.x, worldWidth));
    }),
    bus.on('stratagem:cast', (evt) => {
      audio.playStratagem(computeWorldPan(evt.x, worldWidth));
    }),
    bus.on('battle:finish', (evt) => {
      audio.playVictory(evt.victory);
    }),
  ];

  return () => {
    for (let i = 0; i < unsubs.length; i++) {
      unsubs[i]();
    }
  };
}
