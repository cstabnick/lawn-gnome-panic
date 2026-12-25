import { loadMyGnome } from '@lawn/gnome';
await loadMyGnome();
import Phaser from 'phaser';
import { MAP_W, MAP_H, COLORS } from './config';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';

new Phaser.Game({
  // Canvas, not WebGL: rotated images of Graphics-generated textures drew clipped under WebGL (Phaser 4.2.1, seen in
  // headless Chromium). Canvas draws them right and is plenty for a few hundred 2D sprites.
  type: Phaser.CANVAS,
  parent: 'game',
  width: MAP_W,
  height: MAP_H,
  backgroundColor: COLORS.background,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, GameScene],
});
