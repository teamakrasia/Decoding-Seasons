// Adds Scene 3 (First contact). Run from the project root: node apply-scene3.mjs
// Nothing is written unless every edit matches.
import { readFileSync, writeFileSync } from 'node:fs';

const files = new Map();
function edit(path, from, to, end) {
  if (!files.has(path)) {
    const raw = readFileSync(path, 'utf8');
    files.set(path, { crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') });
  }
  const file = files.get(path);
  const parts = file.text.split(from);
  if (parts.length !== 2) throw new Error(`${path}: expected one match for ${JSON.stringify(from)}`);
  let rest = parts[1];
  if (end) {
    const at = rest.indexOf(end);
    if (at < 0) throw new Error(`${path}: missing ${JSON.stringify(end)}`);
    rest = rest.slice(at);
  }
  file.text = parts[0] + to + rest;
}

const data = 'src/content/cutscenes.ts';
edit(data, `  left?: boolean;\n}`, `  left?: boolean;\n  /** Typewriter delay per character, for slower voices. */\n  typeMs?: number;\n}`);
edit(data, `tint: 0x4a1620, color: '#a83b2a' }`, `tint: 0x4a1620, color: '#a83b2a', typeMs: 70 }`);
edit(data, `'shake' | 'flicker';`, `'shake' | 'flicker' | 'tear';`);
edit(data, `'first-contact': [\n    fx('shake'),`, `'first-contact': [\n    fx('shake', 'tear'),`);
edit(data, `/** Boss taunts are toasts`, `/** Story beats that follow a level's chat. */
const STORY_AFTER: Partial<Record<string, CutsceneId>> = { '1-2': 'first-contact' };

/** Everything that plays over the results screen after a level, in order. */
export function scenesAfter(levelId: string): CutsceneId[] {
  return [chatFor(levelId), STORY_AFTER[levelId]].filter((id): id is CutsceneId => Boolean(id));
}

/** Boss taunts are toasts`);

const scene = 'src/scenes/CutsceneScene.ts';
edit(scene, `/**\n * Play an unseen cutscene on top of`, `/**
 * Play the unseen cutscenes in \`ids\`, one after another, on top of \`from\`,
 * which keeps drawing but ignores keys and taps until the last one ends.
 */
export function overlayCutscene(from: Phaser.Scene, ...ids: CutsceneId[]): void {
  const queue = ids.filter((id) => !save.hasSeen(id));
  if (queue.length === 0) return;
  const setInput = (enabled: boolean): void => {
    from.input.enabled = enabled;
    if (from.input.keyboard) from.input.keyboard.enabled = enabled;
  };
  const release = (): void => {
    setInput(true);
    from.scene.stop(SCENES.CUTSCENE);
  };

  // Snapshot once, before the first scene swaps the track.
  const resumeMusic = currentMusicRequest();
  const playNext = (): void => {
    const id = queue.shift();
    if (!id) {
      from.events.off(Phaser.Scenes.Events.SHUTDOWN, release);
      setInput(true);
      if (resumeMusic) playMusic(from, resumeMusic.key, resumeMusic.volume);
      return;
    }
    from.scene.launch(SCENES.CUTSCENE, {
      id,
      // Next tick, so the closing key press is not handled a second time.
      onDone: () => from.time.delayedCall(0, playNext),
    } satisfies CutsceneData);
  };

  setInput(false);
  from.events.once(Phaser.Scenes.Events.SHUTDOWN, release);
  playNext();
}

`, `/**\n * Small handheld-style`);
edit(scene, `delay: TYPE_MS,`, `delay: (beat.say && (SPEAKERS[beat.say[0]] as Speaker).typeMs) || TYPE_MS,`);
edit(scene, `this.cameras.main.shake(420, 0.01);\n`, `this.cameras.main.shake(420, 0.01);\n    if (effects.includes('tear')) this.tear();\n`);
edit(scene, `  /* ------------------------------------------------------------- layout */`, `  /** Red strips that slide in from alternate sides, like a torn frame. */
  private tear(): void {
    const { width, height } = this.scale;
    [0.18, 0.37, 0.55, 0.71, 0.86].forEach((at, i) => {
      const bar = this.add
        .rectangle(i % 2 ? width : -width, height * at, width, 6 + (i % 3) * 8, 0x7a1220, 0.85)
        .setOrigin(0, 0.5)
        .setDepth(9);
      this.tweens.add({
        targets: bar,
        x: 0,
        duration: 260,
        delay: i * 90,
        hold: 500,
        yoyo: true,
        onComplete: () => bar.destroy(),
      });
    });
  }

  /* ------------------------------------------------------------- layout */`);

const result = 'src/scenes/ResultScene.ts';
edit(result, `import { chatFor }`, `import { scenesAfter }`);
edit(result, `const chat = this.complete ? chatFor(data.levelId) : undefined;`, `const story = this.complete ? scenesAfter(data.levelId) : [];`);
edit(result, `if (chat) overlayCutscene(this, chat);`, `overlayCutscene(this, ...story);`);

const unit = 'tests/unit/cutscenes.test.ts';
edit(unit, `chatFor, type Beat }`, `chatFor, scenesAfter, type Beat }`);
edit(unit, `describe('post-level chats', () => {`, `describe('story after a level', () => {
  it('plays first contact after the 1-2 chat only', () => {
    expect(scenesAfter('1-2')).toEqual(['chat-1-2', 'first-contact']);
    expect(scenesAfter('1-1')).toEqual(['chat-1-1']);
    expect(scenesAfter('2-1')).toEqual([]);
  });
});

describe('post-level chats', () => {`);

// 1-2 now needs more taps to get through both scenes.
edit('tests/e2e/cutscene.spec.ts', `i < 12 &&`, `i < 24 &&`);

edit('docs/PROGRESS.md', `## Log\n\n`, `## Log

### 2026-12-26 - Scene 3, first contact
- **Changed**: \`first-contact\` plays after the 1-2 chat; \`overlayCutscene\` accepts a queue; new \`tear\` effect; slower typing for \`???\`.
- **Files**: \`src/content/cutscenes.ts\`, \`src/scenes/CutsceneScene.ts\`, \`src/scenes/ResultScene.ts\`, \`tests/unit/cutscenes.test.ts\`, \`tests/e2e/cutscene.spec.ts\`
- **Verified**: typecheck, unit tests, cutscene and smoke e2e specs.

`);

for (const [path, { crlf, text }] of files) {
  writeFileSync(path, crlf ? text.replace(/\n/g, '\r\n') : text);
  console.log('updated', path);
}
