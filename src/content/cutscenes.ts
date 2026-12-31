/**
 * Every cutscene line, as plain data (no Phaser), so the script can be edited
 * and unit-tested without touching the scene that plays it.
 */
export interface Speaker {
  name: string;
  /** Portrait texture key. Speakers without one appear as a centred popup. */
  texture?: string;
  tint?: number;
  /** Text colour; defaults to the menu ink. */
  color?: string;
  /** Where the face sits in the frame (0..1 down) and the share of the frame it fills. */
  focus?: [y: number, size: number];
  /** Portrait sits on the left (Patch) instead of the right. */
  left?: boolean;
  /** Typewriter delay per character, for slower voices. */
  typeMs?: number;
}

export const SPEAKERS = {
  system: { name: 'System' },
  patch: { name: 'Patch', texture: 'hero-v2-hd', focus: [0.49, 0.48], left: true },
  compiler: { name: 'Old Compiler', texture: 'keeper-spring-hd', focus: [0.47, 0.53] },
  daemon: { name: 'Sunny Daemon', texture: 'keeper-summer-hd', focus: [0.47, 0.53] },
  cloud: { name: 'Cloud Server', texture: 'keeper-rainy-hd', focus: [0.47, 0.53] },
  leaf: { name: 'Stack Leaf', texture: 'keeper-autumn-hd', focus: [0.47, 0.53] },
  thread: { name: 'Frozen Thread', texture: 'keeper-winter-hd', focus: [0.47, 0.53] },
  unknown: { name: '???', texture: 'foe-boss-hd', tint: 0x4a1620, color: '#a83b2a', typeMs: 70 },
  error: { name: 'The Error', texture: 'foe-boss-hd', color: '#a83b2a' },
  collector: { name: 'Garbage Collector', texture: 'keeper-collector-hd', focus: [0.47, 0.53] },
} satisfies Record<string, Speaker>;

export type SpeakerId = keyof typeof SPEAKERS;
export type CutsceneEffect =
  | 'shake'
  | 'flicker'
  | 'tear'
  | 'shadow'
  | 'vanish'
  | 'crack'
  | 'fall'
  | 'seasons'
  | 'party'
  | 'the-end';

/** A spoken line, or (with no `say`) a wordless moment that plays effects. */
export interface Beat {
  say?: [SpeakerId, string];
  effects?: CutsceneEffect[];
  /** A wordless beat that waits for a key or tap instead of moving on. */
  hold?: boolean;
}

const say = (speaker: SpeakerId, line: string): Beat => ({ say: [speaker, line] });
const fx = (...effects: CutsceneEffect[]): Beat => ({ effects });

export const CUTSCENES = {
  intro: [
    say('system', 'Deploying v2.0… Friday, 5:59 PM.'),
    say('system', '5 seasons OK. 1 season: undefined.'),
    say('system', 'Deploy anyway? Y'),
    fx('shake', 'flicker'),
    say('compiler', "Wake up. You're the hotfix."),
    say('patch', 'How bad is it?'),
    say('compiler', 'Only spring still compiles. Start there.'),
  ],
  'chat-1-1': [
    say('compiler', "Spring is holding. It's load-bearing."),
    say('patch', 'What broke the rest?'),
    say('compiler', "Something in Core.dll calls functions that don't exist."),
  ],
  'chat-1-2': [
    say('daemon', 'The sun() loop finally yielded!'),
    say('patch', 'You left the bottles?'),
    say('daemon', "Hydration is memory management. You're welcome."),
  ],
  'chat-1-3': [
    say('cloud', 'Leak sealed. The heap has stopped dripping.'),
    say('patch', 'Who caused it?'),
    say('cloud', 'Something took the water. Like it needed some.'),
  ],
  'chat-1-4': [
    say('leaf', 'No more stray pointers. I can sit still!'),
    say('patch', 'They all pointed downward.'),
    say('leaf', 'Toward Core.dll. It signs its commits "undefined".'),
  ],
  'chat-1-5': [
    say('thread', 'Deadlock cleared. I waited so long.'),
    say('patch', 'For what?'),
    say('thread', "For someone else to move first. It's still waiting too."),
  ],
  'first-contact': [
    fx('shake', 'tear'),
    say('unknown', 'wh0 took… the h e a t'),
    say('patch', "Who's there?"),
    say('unknown', 'null'),
  ],
  echo: [
    fx('shadow'),
    say('patch', "You're breaking the seasons."),
    say('unknown', "You're… breaking… the seasons."),
    say('patch', "No. I'm fixing them."),
    say('unknown', 'Fix… ing.'),
    fx('vanish'),
  ],
  drop: [
    fx('shake', 'crack'),
    fx('fall'),
    say('compiler', "(static) Patch? That's Core.dll. I can't compile down there."),
    say('patch', 'Then keep spring running.'),
  ],
  'boss-intro': [
    say('error', 'ERROR 500. You fixed spring. Summer. All of them.'),
    say('patch', "That's the job."),
    say('error', 'Then fix me.'),
    say('patch', "…You're not in the spec."),
    say('error', 'I WAS.'),
    fx('shake'),
  ],
  'boss-last-hp': [
    fx('flicker'),
    say('error', "If I take all of them, I'll be something."),
    say('patch', "You'll be noise."),
    say('error', 'Noise is better than nothing!'),
  ],
  definition: [
    say('system', 'DELETE?'),
    say('error', "Do it. That's what hotfixes do."),
    say('patch', 'Some do. What were you meant to be?'),
    say('error', '…The quiet one. After autumn. Before the cold.'),
    say('patch', 'Lanterns. Long evenings.'),
    say('system', 'season hush = defined'),
    say('error', "Hush. That's… me?"),
    say('patch', "That's you."),
  ],
  epilogue: [
    say('collector', 'I came to collect an error. I find none.'),
    say('patch', 'It just needed finishing.'),
    say('collector', 'Who shipped it unfinished?'),
    say('system', 'Last commit: Friday, 5:59 PM. Author:'),
    say('collector', "Hm. I'm marking your branch unmerged. It's an honour."),
    say('patch', 'Is it?'),
    say('collector', 'Nobody can overwrite it.'),
  ],
  ending: [
    fx('seasons'),
    say('system', 'Redeploying v2.0… Wednesday, 9:00 AM.'),
    say('system', '5 seasons OK. 0 errors.'),
    fx('party'),
    say('compiler', 'It all compiles. Every season.'),
    say('daemon', 'No loops, no leaks. I might even nap.'),
    say('thread', 'Nobody is waiting on anybody. Come join us.'),
    say('patch', 'Ship it. Not on a Friday.'),
    { effects: ['the-end'], hold: true },
  ],
} satisfies Record<string, Beat[]>;

export type CutsceneId = keyof typeof CUTSCENES;

/** The chat that follows a level, if it has one. */
export function chatFor(levelId: string): CutsceneId | undefined {
  const id = `chat-${levelId}`;
  return id in CUTSCENES ? (id as CutsceneId) : undefined;
}

/** Story beats that follow a level's chat. */
const STORY_AFTER: Partial<Record<string, CutsceneId[]>> = {
  '1-2': ['first-contact'],
  '1-4': ['echo'],
  '1-5': ['drop'],
  '2-1': ['epilogue', 'ending'],
};

/** Everything that plays over the results screen after a level, in order. */
export function scenesAfter(levelId: string): CutsceneId[] {
  const chat = chatFor(levelId);
  return [...(chat ? [chat] : []), ...(STORY_AFTER[levelId] ?? [])];
}

/** Boss taunts are toasts during the fight, not scenes. */
export const BOSS_TAUNTS = {
  autumn: "I'll take the wind.",
  winter: 'Freeze. Like you left me.',
  spring: 'Even spring had a name.',
  rainy: 'Six seasons were planned. SIX.',
} as const;
