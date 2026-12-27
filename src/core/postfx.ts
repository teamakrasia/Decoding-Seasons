import Phaser from 'phaser';
import { highGraphics } from '@/systems/quality';

const KEY = 'SoftFilm';

/**
 * One texture fetch: a gentle ACES filmic curve. The old 17-tap bloom pass was
 * far too expensive for phones; additive glow sprites provide the bloom look.
 */
const FRAG = `
precision mediump float;
uniform sampler2D uMainSampler;
varying vec2 outTexCoord;
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec4 base = texture2D(uMainSampler, outTexCoord);
  // Blended, so seasonal colours stay saturated.
  vec3 color = mix(base.rgb, aces(base.rgb * 1.12), 0.35);
  gl_FragColor = vec4(color, base.a);
}`;

class SoftFilm extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game: Phaser.Game) {
    super({ game, name: KEY, fragShader: FRAG });
  }

  override onDraw(target: Phaser.Renderer.WebGL.RenderTarget): void {
    this.bindAndDraw(target);
  }
}

function hasPostFx(camera: Phaser.Cameras.Scene2D.Camera): boolean {
  const existing = camera.getPostPipeline(KEY);
  return Array.isArray(existing) ? existing.length > 0 : Boolean(existing);
}

/** Applies to the world camera only, so the HUD scene is untouched. No-op on Canvas or Low. */
export function applyPostFx(scene: Phaser.Scene): void {
  const renderer = scene.renderer;
  if (!highGraphics()) return;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  const camera = scene.cameras.main;
  if (!camera || hasPostFx(camera)) return;

  renderer.pipelines.addPostPipeline(KEY, SoftFilm);
  camera.setPostPipeline(KEY);

  // Phaser's Camera.destroy() does not reset post pipelines, so each scene
  // restart would otherwise leave another SoftFilm instance in the renderer.
  camera.once(Phaser.Cameras.Scene2D.Events.DESTROY, () => camera.resetPostPipeline());
}
