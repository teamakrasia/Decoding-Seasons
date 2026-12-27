import Phaser from 'phaser';
import { save } from '@/systems/SaveManager';

const KEY = 'SoftFilm';

/** One pass: a subtle bloom on bright pixels, then a gentle ACES filmic curve. */
const FRAG = `
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uTexel;
varying vec2 outTexCoord;
vec3 bright(vec2 offset) {
  return max(texture2D(uMainSampler, outTexCoord + offset * uTexel).rgb - 0.86, 0.0);
}
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec4 base = texture2D(uMainSampler, outTexCoord);
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982;
    vec2 d = vec2(cos(a), sin(a));
    glow += bright(d * 3.0) + bright(d * 7.0) * 0.6;
  }
  vec3 color = base.rgb + glow * 0.09;
  // Blended, so seasonal colours stay saturated.
  color = mix(color, aces(color * 1.12), 0.35);
  gl_FragColor = vec4(color, base.a);
}`;

class SoftFilm extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game: Phaser.Game) {
    super({ game, name: KEY, fragShader: FRAG });
  }

  override onDraw(target: Phaser.Renderer.WebGL.RenderTarget): void {
    this.set2f('uTexel', 1 / target.width, 1 / target.height);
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
  if (save.settings.graphics !== 'high') return;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  const camera = scene.cameras.main;
  if (!camera || hasPostFx(camera)) return;

  renderer.pipelines.addPostPipeline(KEY, SoftFilm);
  camera.setPostPipeline(KEY);

  // Phaser's Camera.destroy() does not reset post pipelines, so each scene
  // restart would otherwise leave another SoftFilm instance in the renderer.
  camera.once(Phaser.Cameras.Scene2D.Events.DESTROY, () => camera.resetPostPipeline());
}
