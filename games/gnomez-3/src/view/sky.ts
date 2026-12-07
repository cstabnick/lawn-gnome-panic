// Sun, moon, ambient and fog by hour and weather. E1 stub; E4.5 fills it, E7.3 adds night and fog.
import type * as THREE from 'three';
import type { WorldClock } from '../game/types';

export function createSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer): {
  update(clock: WorldClock, weather: 'clear' | 'fog' | 'rain'): void;
} {
  void scene; void renderer;
  return { update() {} };
}
