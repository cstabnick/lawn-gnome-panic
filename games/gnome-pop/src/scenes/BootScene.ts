import Phaser from 'phaser';
import { SCENES } from '../config';

/** STUB (filled by the view issue): generates every TEX texture, then starts the game. */
export class BootScene extends Phaser.Scene {
  constructor() { super(SCENES.boot); }
  create(): void {
    this.scene.start(SCENES.game);
  }
}
