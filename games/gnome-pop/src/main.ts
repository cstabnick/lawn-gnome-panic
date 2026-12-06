import { loadMyGnome } from '@lawn/gnome';
await loadMyGnome();
import Phaser from 'phaser';
import { MAP_W, MAP_H, COLORS } from './config';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: MAP_W,
  height: MAP_H,
  backgroundColor: COLORS.background,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, GameScene],
});
