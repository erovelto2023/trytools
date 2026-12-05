import type {
  Action,
  Character,
  Hotspot,
  InteractionSet,
  Item,
  Project,
  Room,
  Vec,
} from './types';
import { uid } from './ids';
import { belfryBackground, hallBackground, streetBackground } from './demoArt';
import { libraryBackground, rooftopBackground, workshopBackground } from './demoScenes';
import { demoIcons } from './demoIcons';
import { extraDemoIcons } from './demoIconsExtra';
import { demoAudio, AUDIO } from './demoAudio';
import { characterArt } from './demoAssets';
import { newCharacter, newItem, emptyInteractions } from './lib/defaults';

const poly = (...points: [number, number][]): Vec[] => points.map(([x, y]) => ({ x, y }));
const act = (type: Action['type'], props: Record<string, unknown>): Action =>
  ({ id: uid('act'), type, ...props }) as Action;

const say = (speaker: string, text: string): Action => act('say', { speaker, text });
const give = (itemId: string): Action => act('giveItem', { itemId });
const remove = (itemId: string): Action => act('removeItem', { itemId });
const setFlag = (flag: string, value = true): Action => act('setFlag', { flag, value });
const score = (amount: number): Action => act('addScore', { amount });
const wait = (ms: number): Action => act('wait', { ms });
const playSound = (soundId: string, volume = 0.8): Action => act('playSound', { soundId, volume });
const playMusic = (musicId: string, fadeMs = 500): Action => act('playMusic', { musicId, fadeMs });
const stopMusic = (fadeMs = 500): Action => act('stopMusic', { fadeMs });
const goTo = (roomId: string, x: number, y: number): Action => act('goToRoom', { roomId, x, y });
const moveCharacter = (characterId: string, x: number, y: number): Action => act('moveCharacter', { characterId, x, y });
const faceDirection = (characterId: string, direction: 'down' | 'left' | 'right' | 'up'): Action =>
  act('faceDirection', { characterId, direction });
const animate = (characterId: string, animationId: string, shouldWait = true): Action =>
  act('animate', { characterId, animationId, wait: shouldWait });
const transition = (style: 'fade' | 'wipe', ms = 500): Action => act('transition', { style, ms });
const shake = (intensity = 6, ms = 500): Action => act('shake', { intensity, ms });
const win = (title: string, text: string): Action => act('win', { title, text });
const ifFlag = (flag: string, value: boolean, thenActions: Action[], otherwiseActions: Action[] = []): Action =>
  act('ifFlag', { flag, value, then: thenActions, otherwise: otherwiseActions });
const ifItem = (itemId: string, thenActions: Action[], otherwiseActions: Action[] = []): Action =>
  act('ifItem', { itemId, then: thenActions, otherwise: otherwiseActions });
const journal = (entryId: string, mode: 'add' | 'complete' = 'add'): Action =>
  act('journal', { entryId, mode });
const openActivity = (
  activityId: string,
  onSuccess: Action[],
  onFailure: Action[] = [],
  onCancel: Action[] = [],
): Action => act('openActivity', { activityId, onSuccess, onFailure, onCancel });
const setQuest = (questId: string, state: 'hidden' | 'active' | 'complete' | 'failed' = 'active'): Action =>
  act('setQuest', { questId, state });
const completeObjective = (questId: string, objectiveId: string): Action =>
  act('completeObjective', { questId, objectiveId });
const addVariable = (variable: string, amount: number): Action => act('addVariable', { variable, amount });
const choice = (prompt: string, options: [string, Action[]][]): Action =>
  act('choice', {
    prompt,
    options: options.map(([text, actions]) => ({ id: uid('opt'), text, actions })),
  });

const interactions = (parts: Partial<InteractionSet>): InteractionSet => ({
  ...emptyInteractions(),
  ...parts,
  use: parts.use ?? {},
});

const ITEMS = {
  crowbar: 'item-crowbar',
  brasskey: 'item-brasskey',
  note: 'item-note',
  bentcog: 'item-bentcog',
  oilcan: 'item-oilcan',
  oiledcog: 'item-oiledcog',
  towerseal: 'item-towerseal',
};

const ROOMS = {
  square: 'room-street',
  hall: 'room-hall',
  workshop: 'room-workshop',
  library: 'room-library',
  belfry: 'room-belfry',
  roof: 'room-roof',
};

const CHARS = {
  mira: 'char-mira',
  tobias: 'char-tobias',
  ada: 'char-ada',
  elowen: 'char-elowen',
  tock: 'char-tock',
};

const JOURNAL = {
  clocktower: 'journal-clocktower',
  goingTrain: 'journal-going-train',
  roof: 'journal-roof',
  bell: 'journal-bell',
};

const VARIABLES = {
  gears: 'clock_gears',
  rings: 'bell_rings',
};

const ACTIVITY = {
  benchTrial: 'activity-bench-trial',
};

const QUEST = {
  clocktower: 'quest-wake-clocktower',
};

const OBJECTIVES = {
  findCog: 'objective-find-cog',
  fitCog: 'objective-fit-cog',
  wakeBell: 'objective-wake-bell',
};

function hotspot(
  id: string,
  name: string,
  points: Vec[],
  walkTo: Vec,
  parts: Partial<InteractionSet>,
): Hotspot {
  return { id, name, polygon: points, walkTo, interactions: interactions(parts) };
}

const door = (roomId: string, x: number, y: number, style: 'fade' | 'wipe' = 'wipe'): Action[] => [
  transition(style, 420),
  goTo(roomId, x, y),
];

export function createDemoProject(): Project {
  const icons = demoIcons();
  const extras = extraDemoIcons();
  const squareBg = streetBackground();
  const hallBg = hallBackground();
  const workshopBg = workshopBackground();
  const libraryBg = libraryBackground();
  const belfryBg = belfryBackground();
  const roofBg = rooftopBackground();

  const miraArt = characterArt('mira', {
    skin: '#d8a47f',
    shirt: '#3f8ea8',
    hair: '#2c1e17',
    accent: '#8fe3ff',
    coat: '#274a59',
  });
  const tobiasArt = characterArt('tobias', {
    skin: '#d6a57f',
    shirt: '#8a5a3a',
    hair: '#cfcabb',
    accent: '#ffd479',
    coat: '#4d3628',
  });
  const adaArt = characterArt('ada', {
    skin: '#b97d5a',
    shirt: '#6f4b7a',
    hair: '#242028',
    accent: '#e5b86f',
    coat: '#3a3040',
  });
  const elowenArt = characterArt('elowen', {
    skin: '#e1b18a',
    shirt: '#466b4f',
    hair: '#b6a18b',
    accent: '#a8d7c0',
    coat: '#2f4237',
  });
  const tockArt = characterArt('tock', {
    skin: '#8f8f96',
    shirt: '#5f6d77',
    hair: '#1f2429',
    accent: '#f0b429',
    coat: '#343a40',
  });

  const items: Item[] = [
    {
      ...newItem('Rusty Crowbar'),
      id: ITEMS.crowbar,
      color: '#a8482f',
      description: 'A blunt instrument with a convincing argument.',
      lookText: 'A rust-flecked crowbar. Good for stubborn locks and stubborn people.',
      icon: icons.crowbar,
    },
    {
      ...newItem('Brass Key'),
      id: ITEMS.brasskey,
      color: '#d8b25c',
      description: 'A small key on a paper tag: BELFRY CHEST.',
      lookText: 'A small brass key. The paper tag reads: BELFRY CHEST.',
      icon: icons.key,
    },
    {
      ...newItem("Curator's Note"),
      id: ITEMS.note,
      color: '#e6dcc2',
      description: 'A folded note in faded ink.',
      lookText: '"The bent cog is in the workshop. Oil it before it goes near the clock. — T."',
      icon: icons.note,
    },
    {
      ...newItem('Bent Cog'),
      id: ITEMS.bentcog,
      color: '#9a9aa4',
      description: 'A spare cog with two teeth out of line.',
      lookText: 'The teeth are bent, but the axle and hub are sound. Oil might persuade it.',
      icon: extras.bentCog,
    },
    {
      ...newItem('Oil Can'),
      id: ITEMS.oilcan,
      color: '#5f9d91',
      description: 'A clockmaker’s oil can, still half full.',
      lookText: 'A fine brass spout and a smell of machine oil. Elowen keeps her tools well.',
      icon: extras.oilCan,
    },
    {
      ...newItem('Oiled Cog'),
      id: ITEMS.oiledcog,
      color: '#b08a3e',
      description: 'A bent cog, oiled until it turns freely.',
      lookText: 'The teeth have eased back into line. It turns without complaint.',
      icon: icons.cog,
    },
    {
      ...newItem('Tower Seal'),
      id: ITEMS.towerseal,
      color: '#b45a4a',
      description: 'A heavy wax seal stamped with the clocktower crest.',
      lookText: 'The wax is old, but the crest is unmistakable. The bell will answer this.',
      icon: extras.towerSeal,
    },
  ];

  const mira: Character = {
    ...newCharacter('Mira', true),
    ...miraArt,
    id: CHARS.mira,
    shirtColor: '#3f8ea8',
    hairColor: '#2c1e17',
    height: 76,
    speechColor: '#8fe3ff',
    startRoomId: ROOMS.square,
    startPos: { x: 320, y: 330 },
    interactions: interactions({
      look: [say('narrator', 'Mira, clocktower enthusiast and part-time snoop.')],
    }),
  };

  const tobias: Character = {
    ...newCharacter('Tobias', false),
    ...tobiasArt,
    id: CHARS.tobias,
    shirtColor: '#8a5a3a',
    hairColor: '#cfcabb',
    height: 70,
    startRoomId: ROOMS.square,
    startPos: { x: 438, y: 312 },
    facing: 'left',
    speechColor: '#ffd479',
    interactions: interactions({
      look: [say('narrator', 'An old man in a patched coat, watching the tower with tired eyes.')],
      interact: [say(CHARS.tobias, "Mind the cobbles, they're slippery this time of night.")],
      use: {
        [ITEMS.crowbar]: [say(CHARS.tobias, "A crowbar? I'm not that rusty yet!")],
      },
    }),
    dialog: [
      {
        id: 'topic-who',
        option: 'Who are you?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.tobias, "Tobias. I've kept this clock for forty years, back when it still chimed."),
          say(CHARS.tobias, "Now the old girl's silent. A shame, isn't it?"),
        ],
      },
      {
        id: 'topic-why',
        option: 'Why has the clock stopped?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.tobias, 'The going train lost its cog. I would fix it myself, but my knees and that ladder disagree.'),
          say(CHARS.tobias, 'There is a spare cog in the workshop. The cabinet key is in the hall.'),
          say(CHARS.tobias, 'The workshop bin is full of bent parts. Ada can tell you which one still has a chance.'),
        ],
      },
      {
        id: 'topic-cabinet',
        option: 'Tell me about the cabinet.',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.tobias, "Black oak, brass lock, and a temper. It's through the tower door, left side of the hall."),
          say(CHARS.tobias, 'The belfry chest is up the workshop stairs. The old seal is inside. Do not lose it.'),
        ],
      },
      {
        id: 'topic-fixed',
        option: "It's working again!",
        condition: { type: 'flag', key: 'clock_fixed' },
        once: true,
        actions: [
          say(CHARS.tobias, 'You did it? Listen to that! Forty years of silence...'),
          animate(CHARS.tobias, tobiasArt.talkAnimationId, true),
          say('narrator', 'Somewhere above, the great bell begins to chime across the square.'),
          say(CHARS.tobias, 'Tobias owes you a cup of tea. And maybe a medal.'),
          score(10),
        ],
      },
    ],
  };

  const ada: Character = {
    ...newCharacter('Ada', false),
    ...adaArt,
    id: CHARS.ada,
    shirtColor: '#6f4b7a',
    hairColor: '#242028',
    height: 68,
    startRoomId: ROOMS.workshop,
    startPos: { x: 470, y: 326 },
    facing: 'left',
    speechColor: '#e5b86f',
    wander: true,
    wanderRadius: 64,
    interactions: interactions({
      look: [say('narrator', 'Ada, the clockmaker’s apprentice, has sawdust on her sleeves and a gear in her hair.')],
      interact: [say(CHARS.ada, 'Careful. Everything on that bench is either sharp, hot, or both.')],
      use: {
        [ITEMS.bentcog]: [say(CHARS.ada, 'That one has character. Oil it and it may still earn its keep.')],
      },
    }),
    dialog: [
      {
        id: 'topic-ada-help',
        option: 'How do I fix the clock?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          moveCharacter(CHARS.ada, 540, 330),
          faceDirection(CHARS.ada, 'left'),
          animate(CHARS.ada, adaArt.talkAnimationId, true),
          say(CHARS.ada, 'The going train needs a cog that turns cleanly. The scrap bin has one, but it is bent.'),
          say(CHARS.ada, 'Elowen in the library keeps the fine oil. Ask nicely. Or ask cleverly.'),
          playSound(AUDIO.click, 0.8),
        ],
      },
      {
        id: 'topic-ada-oil',
        option: 'I have the oil.',
        condition: { type: 'flag', key: 'oil_found' },
        once: true,
        actions: [
          say(CHARS.ada, 'Then put the two together in your inventory. A little patience, a little oil.'),
          setFlag('ada_advice'),
          score(5),
        ],
      },
      {
        id: 'topic-ada-done',
        option: 'The clock is running.',
        condition: { type: 'flag', key: 'clock_fixed' },
        once: true,
        actions: [
          say(CHARS.ada, 'Ha! I knew the old girl had another chime in her.'),
          say(CHARS.ada, 'Go on up to the roof. Tobias will want to hear the bell from the square.'),
        ],
      },
    ],
  };

  const elowen: Character = {
    ...newCharacter('Elowen', false),
    ...elowenArt,
    id: CHARS.elowen,
    shirtColor: '#466b4f',
    hairColor: '#b6a18b',
    height: 72,
    startRoomId: ROOMS.library,
    startPos: { x: 220, y: 326 },
    facing: 'right',
    speechColor: '#a8d7c0',
    interactions: interactions({
      look: [say('narrator', 'Elowen, keeper of the town archive, has the calm of someone who has read every ending.')],
      interact: [say(CHARS.elowen, 'Whisper, please. The books are sleeping.')],
    }),
    dialog: [
      {
        id: 'topic-elowen-who',
        option: 'Who are you?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.elowen, 'Elowen. I keep the archive, the maps, and the key to the oil cupboard.'),
          say(CHARS.elowen, 'Tobias keeps the clock. Or he did, before the tower went quiet.'),
        ],
      },
      {
        id: 'topic-elowen-clock',
        option: 'I need clock oil.',
        condition: { type: 'none', key: '' },
        once: false,
        actions: [
          say(CHARS.elowen, 'The tower has asked for help before. People promise. The tower waits anyway.'),
          choice('Elowen waits, one hand on the archive drawer.', [
            [
              'I will repair the clock. I mean it.',
              [
                setFlag('elowen_helped'),
                say(CHARS.elowen, 'Then take the fine oil. Bring the bell back to the square and I will believe you.'),
                give(ITEMS.oilcan),
                playSound(AUDIO.click, 0.7),
                score(5),
              ],
            ],
            [
              'What happened to the last clockmaker?',
              [
                say(CHARS.elowen, 'Tobias happened. He stayed. That is not the same as failing.'),
                say(CHARS.elowen, 'The cupboard is still locked. I am still listening.'),
              ],
            ],
          ]),
        ],
      },
      {
        id: 'topic-elowen-archive',
        option: 'What is in the archive?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.elowen, 'Maps, deeds, three hundred years of weather, and a very stubborn index.'),
          say(CHARS.elowen, 'The tower plans show a roof hatch. Only the tower seal opens the bell housing.'),
        ],
      },
    ],
  };

  const tock: Character = {
    ...newCharacter('Tock', false),
    ...tockArt,
    id: CHARS.tock,
    shirtColor: '#5f6d77',
    hairColor: '#1f2429',
    height: 66,
    startRoomId: ROOMS.belfry,
    startPos: { x: 330, y: 324 },
    facing: 'down',
    speechColor: '#f0b429',
    interactions: interactions({
      look: [say('narrator', 'A small brass automaton watches the empty gear socket. Its pendulum heart ticks without sound.')],
      interact: [say(CHARS.tock, 'Tick. Tock. The train is incomplete.')],
      use: {
        [ITEMS.oiledcog]: [say(CHARS.tock, 'A clean part. A good part. The tower will remember this.')],
      },
    }),
    dialog: [
      {
        id: 'topic-tock',
        option: 'What are you?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          animate(CHARS.tock, tockArt.talkAnimationId, true),
          say(CHARS.tock, 'A keeper of small seconds. I was built to count the quiet between chimes.'),
          say(CHARS.tock, 'The going train stopped. The chest key sleeps in the hall. The seal sleeps in the chest.'),
        ],
      },
      {
        id: 'topic-tock-bell',
        option: 'What happens when the bell rings?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.tock, 'The square remembers. The tower remembers. You may choose what the bell says.'),
          say(CHARS.tock, 'Ring it, or leave it sleeping. Both are endings.'),
        ],
      },
    ],
  };

  const rooms: Room[] = [
    {
      id: ROOMS.square,
      name: 'Clocktower Square',
      description: 'A cobbled square at dusk, beneath the stopped clock.',
      background: squareBg,
      placeholder: '#233246',
      width: 640,
      height: 360,
      musicId: AUDIO.square,
      ambienceId: null,
      walkable: [poly([26, 300], [616, 300], [616, 354], [26, 354])],
      walkBehind: [{ polygon: poly([440, 204], [586, 204], [586, 306], [440, 306]), baseline: 306 }],
      playerStart: { x: 320, y: 330 },
      hotspots: [
        hotspot('hs-clock', 'Clock Face', poly([266, 82], [344, 82], [344, 154], [266, 154]), { x: 305, y: 316 }, {
          look: [say('narrator', 'The great clock stands frozen at 11:52. Its hands have not moved in years.')],
          interact: [say('narrator', 'Painted iron, far above your head. No use pushing from down here.')],
          talk: [say('narrator', 'Clocks are not much for conversation.')],
        }),
        hotspot('hs-door', 'Tower Door', poly([270, 190], [340, 190], [340, 294], [270, 294]), { x: 305, y: 316 }, {
          look: [say('narrator', 'A heavy oak door, warped by weather. It stands ajar.')],
          interact: door(ROOMS.hall, 326, 330),
          talk: [say('narrator', 'You knock anyway. The door swings inward.')],
        }),
        hotspot('hs-board', 'Notice Board', poly([54, 200], [160, 200], [160, 296], [54, 296]), { x: 108, y: 318 }, {
          look: [
            say(
              'narrator',
              'The town notices: a lost cat, a bake sale, and a faded plea — "WANTED: anyone who can fix the clock. Ask for Tobias."',
            ),
          ],
          interact: [say('narrator', 'The notices are nailed down tight against the weather.')],
          talk: [say('narrator', 'The paper flaps in the wind. It has little to say.')],
        }),
        hotspot('hs-bench', 'Bench', poly([446, 208], [580, 208], [580, 300], [446, 300]), { x: 512, y: 318 }, {
          look: [say('narrator', 'A slatted bench, damp with evening air. Something glints beneath it.')],
          interact: [
            ifFlag(
              'bench_searched',
              false,
              [
                say('narrator', 'You kneel and feel along the slats. A rusty crowbar is wedged underneath.'),
                say('player', 'Better than nothing.'),
                give(ITEMS.crowbar),
                setFlag('bench_searched'),
                playSound(AUDIO.click, 0.8),
                score(5),
              ],
              [say('narrator', 'Just an old cushion and a smell of wet dog.')],
            ),
          ],
          talk: [say('narrator', 'The bench declines to comment.')],
        }),
      ],
    },
    {
      id: ROOMS.hall,
      name: 'Clocktower Hall',
      description: 'A dusty hall between the square, the workshop and the archive.',
      background: hallBg,
      placeholder: '#302422',
      width: 640,
      height: 360,
      musicId: AUDIO.hall,
      ambienceId: null,
      walkable: [poly([26, 286], [616, 286], [616, 354], [26, 354])],
      walkBehind: [{ polygon: poly([42, 130], [194, 130], [194, 304], [42, 304]), baseline: 304 }],
      playerStart: { x: 326, y: 330 },
      hotspots: [
        hotspot('hs-cabinet', 'Cabinet', poly([48, 136], [188, 136], [188, 298], [48, 298]), { x: 150, y: 322 }, {
          look: [say('narrator', 'A tall black-oak cabinet. The glass doors are filmed with dust and disappointment.')],
          interact: [
            ifFlag(
              'cabinet_open',
              true,
              [say('narrator', 'The cabinet stands open, its lock splintered and its shelves bare.')],
              [
                say('narrator', 'Locked. The little brass keyhole is empty.'),
                say('narrator', 'The hasp looks older than the wood. A firm lever would do it.'),
              ],
            ),
          ],
          talk: [say('narrator', 'You ask the cabinet politely. It keeps its secrets.')],
          use: {
            [ITEMS.crowbar]: [
              ifFlag(
                'cabinet_open',
                true,
                [say('narrator', 'Nothing left but old ledgers and a dead moth.')],
                [
                  say('narrator', 'You wedge the crowbar under the hasp and lean. The old lock gives with a crack.'),
                  setFlag('cabinet_open'),
                  playSound(AUDIO.click, 0.9),
                  say('narrator', 'Inside: a brass key on a paper tag, and a folded note.'),
                  give(ITEMS.brasskey),
                  give(ITEMS.note),
                  score(10),
                ],
              ),
            ],
          },
        }),
        hotspot('hs-stairs', 'Workshop Stairs', poly([424, 92], [618, 92], [618, 300], [424, 300]), { x: 500, y: 324 }, {
          look: [say('narrator', 'Stone steps lead up to the workshop. The third one has opinions.')],
          interact: door(ROOMS.workshop, 330, 330),
        }),
        hotspot('hs-portrait', 'Archivist Passage', poly([196, 118], [248, 118], [248, 184], [196, 184]), { x: 228, y: 320 }, {
          look: [say('narrator', 'A stern painted archivist. The frame is hinged, just slightly.')],
          interact: [
            say('narrator', 'You press the frame. The portrait swings aside, revealing a narrow door to the archive.'),
            ...door(ROOMS.library, 326, 330, 'fade'),
          ],
        }),
        hotspot('hs-street-door', 'Door to Square', poly([284, 156], [368, 156], [368, 294], [284, 294]), { x: 326, y: 318 }, {
          look: [say('narrator', 'The door back to the square. Cold air seeps under it.')],
          interact: door(ROOMS.square, 305, 316, 'fade'),
        }),
      ],
    },
    {
      id: ROOMS.workshop,
      name: 'Clock Workshop',
      description: 'A warm workshop of brass shavings, bent teeth and patient repairs.',
      background: workshopBg,
      placeholder: '#26211d',
      width: 640,
      height: 360,
      musicId: AUDIO.workshop,
      ambienceId: null,
      walkable: [poly([24, 304], [612, 304], [612, 354], [24, 354])],
      walkBehind: [{ polygon: poly([108, 246], [532, 246], [532, 296], [108, 296]), baseline: 296 }],
      playerStart: { x: 330, y: 330 },
      hotspots: [
        hotspot('hs-scrap', 'Scrap Bin', poly([58, 244], [154, 244], [154, 320], [58, 320]), { x: 124, y: 330 }, {
          look: [say('narrator', 'A bin of bent cogs, snapped springs and other small failures waiting for a second chance.')],
          interact: [
            ifFlag(
              'cog_taken',
              false,
              [
                say('narrator', 'You dig through the scrap. One cog still has a sound hub and a stubborn set of teeth.'),
                give(ITEMS.bentcog),
                setFlag('cog_taken'),
                setQuest(QUEST.clocktower),
                completeObjective(QUEST.clocktower, OBJECTIVES.findCog),
                playSound(AUDIO.click, 0.8),
                score(5),
              ],
              [say('narrator', 'Only broken teeth and bent axles now.')],
            ),
          ],
          talk: [say('narrator', 'The scrap bin rattles encouragingly.')],
        }),
        hotspot('hs-workbench', 'Workbench', poly([110, 220], [530, 220], [530, 296], [110, 296]), { x: 320, y: 330 }, {
          look: [
            say('narrator', 'A workbench under a warm lamp. A vise, three screwdrivers, and a mug that has gone cold.'),
          ],
          interact: [
            say('narrator', 'The bench is covered in half-finished repairs. Ada knows where every piece belongs.'),
            say('narrator', 'A note in the margin of the ledger: "Bent cog + fine oil = another year of service."'),
            ifFlag(
              'bench_trial_done',
              false,
              [
                openActivity(
                  ACTIVITY.benchTrial,
                  [
                    say('narrator', 'Ada checks your sequence and nods. "Clean it, oil it, fit it. In that order. Always."'),
                    setFlag('bench_trial_done'),
                    score(5),
                  ],
                  [say(CHARS.ada, 'Not quite. Start with a clean part, then oil, then fit.')],
                  [say(CHARS.ada, 'The bench will still be here when you are ready.')],
                ),
              ],
              [say('narrator', 'Your trial repair sits on the bench, clean, oiled and properly fitted.')],
            ),
          ],
          talk: [say('narrator', 'The workbench is not much of a conversationalist.')],
        }),
        hotspot('hs-workshop-stairs', 'Belfry Stairs', poly([548, 108], [640, 108], [640, 300], [548, 300]), { x: 580, y: 330 }, {
          look: [say('narrator', 'A narrow stair spirals up toward the belfry. The air tastes of old brass.')],
          interact: door(ROOMS.belfry, 400, 330),
        }),
        hotspot('hs-workshop-door', 'Door to Hall', poly([270, 176], [368, 176], [368, 312], [270, 312]), { x: 326, y: 330 }, {
          look: [say('narrator', 'The door back to the hall, warm from the workshop stove.')],
          interact: door(ROOMS.hall, 500, 324, 'fade'),
        }),
      ],
    },
    {
      id: ROOMS.library,
      name: 'Archive Library',
      description: 'A hush of paper, green lamps and histories that refuse to stay closed.',
      background: libraryBg,
      placeholder: '#28231e',
      width: 640,
      height: 360,
      musicId: null,
      ambienceId: AUDIO.library,
      walkable: [poly([24, 304], [612, 304], [612, 354], [24, 354])],
      walkBehind: [{ polygon: poly([208, 212], [432, 212], [432, 296], [208, 296]), baseline: 296 }],
      playerStart: { x: 326, y: 330 },
      hotspots: [
        hotspot('hs-desk', 'Reading Desk', poly([208, 214], [432, 214], [432, 296], [208, 296]), { x: 320, y: 330 }, {
          look: [say('narrator', 'A reading desk under a green lamp. The ledger is open to a page about the bell housing.')],
          interact: [
            ifFlag(
              'elowen_helped',
              true,
              [
                say('narrator', 'A small oil can sits beside the ledger, exactly where Elowen left it.'),
                give(ITEMS.oilcan),
                playSound(AUDIO.click, 0.7),
              ],
              [say('narrator', 'Elowen watches you over the rim of her glasses. The oil cupboard stays shut.')],
            ),
          ],
          talk: [say('narrator', 'The ledger has nothing to add.')],
        }),
        hotspot('hs-shelves', 'Archive Shelves', poly([0, 28], [208, 28], [208, 252], [0, 252]), { x: 116, y: 326 }, {
          look: [
            say('narrator', 'Three hundred years of weather, deeds and arguments, all indexed by decade and grudge.'),
            say('narrator', 'One shelf is labeled: TOWER — BELL — SEALS.'),
          ],
          interact: [say('narrator', 'The index is very strict about silence. You leave it alone.')],
          talk: [say('narrator', 'The books decline to gossip.')],
        }),
        hotspot('hs-library-door', 'Door to Hall', poly([420, 160], [492, 160], [492, 304], [420, 304]), { x: 456, y: 330 }, {
          look: [say('narrator', 'The archive door, with a brass handle worn smooth by careful hands.')],
          interact: door(ROOMS.hall, 228, 320, 'fade'),
        }),
      ],
    },
    {
      id: ROOMS.belfry,
      name: 'The Belfry',
      description: 'The clock mechanism, dusty and waiting for one good turn.',
      background: belfryBg,
      placeholder: '#241c1e',
      width: 640,
      height: 360,
      musicId: null,
      ambienceId: AUDIO.belfry,
      walkable: [poly([30, 300], [612, 300], [612, 354], [30, 354])],
      walkBehind: [{ polygon: poly([450, 192], [586, 192], [586, 306], [450, 306]), baseline: 306 }],
      playerStart: { x: 400, y: 330 },
      hotspots: [
        hotspot('hs-chest', 'Belfry Chest', poly([456, 198], [580, 198], [580, 300], [456, 300]), { x: 518, y: 324 }, {
          look: [say('narrator', 'An iron-bound chest. A brass plate reads: SPARE PARTS.')],
          interact: [
            ifFlag(
              'chest_open',
              true,
              [say('narrator', 'Empty except for a coil of old rope.')],
              [say('narrator', 'Locked. The brass plate hides a small keyhole.')],
            ),
          ],
          talk: [say('narrator', 'The chest has heard it all before.')],
          use: {
            [ITEMS.brasskey]: [
              ifFlag(
                'chest_open',
                true,
                [say('narrator', 'The chest is already open.')],
                [
                  say('narrator', 'The brass key turns with a satisfying click.'),
                  remove(ITEMS.brasskey),
                  setFlag('chest_open'),
                  playSound(AUDIO.click, 0.9),
                  say('narrator', 'Inside, wrapped in oilcloth, sits a heavy wax seal stamped with the tower crest.'),
                  give(ITEMS.towerseal),
                  journal(JOURNAL.roof),
                  score(10),
                ],
              ),
            ],
          },
        }),
        hotspot('hs-mechanism', 'Clock Mechanism', poly([56, 192], [254, 192], [254, 298], [56, 298]), { x: 200, y: 326 }, {
          look: [
            say('narrator', "The clock's going train — a nest of brass gears, frozen mid-turn."),
            say('narrator', "One socket sits empty, its neighbours' teeth chipped from the strain."),
          ],
          interact: [
            ifFlag(
              'clock_fixed',
              true,
              [say('narrator', 'The mechanism hums and clicks, happy at last.')],
              [
                say('narrator', 'A cog-sized gap in the gear train. Something is missing.'),
                say('narrator', 'The axle looks clean and ready for a replacement.'),
              ],
            ),
          ],
          talk: [say('narrator', 'You explain your day to the gears. They listen patiently.')],
          use: {
            [ITEMS.oiledcog]: [
              ifFlag(
                'clock_fixed',
                true,
                [say('narrator', 'The clock is already ticking. Best not to meddle.')],
                [
                  remove(ITEMS.oiledcog),
                  moveCharacter(CHARS.tock, 260, 330),
                  faceDirection(CHARS.tock, 'left'),
                  animate(CHARS.tock, tockArt.talkAnimationId, true),
                  say(CHARS.tock, 'The tooth finds its neighbour. The train remembers its direction.'),
                  playSound(AUDIO.click, 1),
                  shake(7, 900),
                  wait(500),
                  say('narrator', 'You slot the oiled cog onto its axle. The gear bites. Somewhere above, the great bell stirs.'),
                  setFlag('clock_fixed'),
                  completeObjective(QUEST.clocktower, OBJECTIVES.fitCog),
                  journal(JOURNAL.goingTrain, 'complete'),
                  journal(JOURNAL.roof),
                  addVariable(VARIABLES.gears, 1),
                  score(25),
                  transition('wipe', 700),
                  say('narrator', 'The roof hatch releases with a groan of old iron.'),
                ],
              ),
            ],
          },
        }),
        hotspot('hs-roof-hatch', 'Roof Hatch', poly([392, 40], [486, 40], [486, 110], [392, 110]), { x: 438, y: 330 }, {
          look: [say('narrator', 'A hatch overhead, rusted into its frame. The tower mechanism must release it.')],
          interact: [
            ifFlag(
              'clock_fixed',
              true,
              [transition('fade', 500), goTo(ROOMS.roof, 480, 500)],
              [say('narrator', 'The hatch is seized. The clock train must turn before it will open.')],
            ),
          ],
          talk: [say('narrator', 'You knock. The hatch ignores you.')],
        }),
        hotspot('hs-hatch', 'Ladder Down', poly([286, 300], [376, 300], [376, 356], [286, 356]), { x: 330, y: 330 }, {
          look: [say('narrator', 'A steep ladder drops back into the workshop. Going down is easier than going up.')],
          interact: door(ROOMS.workshop, 580, 330, 'fade'),
        }),
        hotspot('hs-window', 'Belfry Window', poly([246, 36], [394, 36], [394, 212], [246, 212]), { x: 330, y: 316 }, {
          look: [say('narrator', 'Moonlight pours through the cracked glass. The whole square is asleep.')],
          interact: [say('narrator', 'The latch is rusted shut. Better to leave the night outside.')],
        }),
      ],
    },
    {
      id: ROOMS.roof,
      name: 'The Rooftop',
      description: 'A wind-scoured walkway above the town, with the great bell waiting.',
      background: roofBg,
      placeholder: '#182535',
      width: 960,
      height: 540,
      musicId: null,
      ambienceId: AUDIO.roof,
      walkable: [poly([70, 448], [890, 448], [890, 518], [70, 518])],
      walkBehind: [
        { polygon: poly([0, 350], [960, 350], [960, 430], [0, 430]), baseline: 430 },
      ],
      playerStart: { x: 480, y: 500 },
      hotspots: [
        hotspot('hs-bell', 'Great Bell', poly([630, 246], [748, 246], [748, 406], [630, 406]), { x: 690, y: 470 }, {
          look: [
            say('narrator', 'The great bell hangs in its housing, older than the tower around it.'),
            say('narrator', 'A wax-sealed clapper waits at the center. The tower has been keeping this moment.'),
          ],
          interact: [
            ifItem(
              ITEMS.towerseal,
              [say('narrator', 'The tower seal in your pocket is warm. The bell is waiting for you to use it.')],
              [say('narrator', 'The bell housing is sealed. A tower seal would open it.')],
            ),
          ],
          use: {
            [ITEMS.towerseal]: [
              say('narrator', 'You press the wax seal into the bell housing. The old crest catches the moonlight.'),
              choice('The bell waits. What will you do?', [
                [
                  'Ring it for the town.',
                  [
                    remove(ITEMS.towerseal),
                    stopMusic(300),
                    playSound(AUDIO.chime, 1),
                    shake(8, 1100),
                    wait(900),
                    playMusic(AUDIO.title, 650),
                    setFlag('clock_fixed'),
                    completeObjective(QUEST.clocktower, OBJECTIVES.wakeBell),
                    journal(JOURNAL.bell, 'complete'),
                    addVariable(VARIABLES.rings, 1),
                    score(50),
                    say('narrator', 'The first chime rolls across the rooftops. Then another. The square below comes awake.'),
                    win(
                      'The Clocktower Restored',
                      'The clock chimes across the square for the first time in forty years. Tobias owes you a cup of tea — and perhaps a medal.',
                    ),
                  ],
                ],
                [
                  'Leave the tower sleeping.',
                  [
                    remove(ITEMS.towerseal),
                    completeObjective(QUEST.clocktower, OBJECTIVES.wakeBell),
                    say('narrator', 'You leave the clapper untouched. The town sleeps on, and the tower keeps its long silence.'),
                    win(
                      'A Quiet Dawn',
                      'Some repairs are not for tonight. The clock waits, patient as ever, and the square keeps its dreams.',
                    ),
                  ],
                ],
              ]),
            ],
          },
        }),
        hotspot('hs-clock-face', 'Clock Face', poly([400, 214], [560, 214], [560, 358], [400, 358]), { x: 480, y: 460 }, {
          look: [say('narrator', 'The clock face is enormous from up here, its hands still frozen at 11:52.')],
          interact: [say('narrator', 'The hands are locked until the going train is repaired below.')],
        }),
        hotspot('hs-vane', 'Weather Vane', poly([820, 246], [900, 292], [900, 350], [820, 350]), { x: 850, y: 460 }, {
          look: [say('narrator', 'A brass weather vane points west. The wind smells of rain and distant chimneys.')],
          interact: [say('narrator', 'It turns a quarter inch, then thinks better of it.')],
        }),
        hotspot('hs-roof-hatch-down', 'Hatch Down', poly([424, 492], [536, 492], [536, 540], [424, 540]), { x: 480, y: 510 }, {
          look: [say('narrator', 'The hatch back down to the belfry, warm light leaking around its edges.')],
          interact: door(ROOMS.belfry, 330, 330, 'fade'),
        }),
      ],
    },
  ];

  return {
    version: 1,
    name: 'The Clocktower Key',
    author: 'Quest Forge demo',
    resolution: { width: 640, height: 360 },
    startRoomId: ROOMS.square,
    showScore: true,
    walkSpeed: 112,
    titleScreen: {
      subtitle: 'A six-scene clockwork mystery',
      background: squareBg,
      musicId: AUDIO.title,
      showAuthor: true,
    },
    audio: demoAudio(),
    depthScale: { enabled: true, min: 0.8, max: 1.08 },
    combinations: [
      {
        id: 'combo-cog-oil',
        itemA: ITEMS.bentcog,
        itemB: ITEMS.oilcan,
        resultItemId: ITEMS.oiledcog,
        removeA: true,
        removeB: true,
        actions: [
          say('narrator', 'You work a little oil into the bent teeth. The cog turns, catches, then settles into a clean rhythm.'),
          playSound(AUDIO.click, 0.8),
          score(5),
        ],
      },
    ],
    textSpeed: 34,
    autoAdvance: false,
    reducedMotion: false,
    footstepSoundId: AUDIO.footstep,
    variables: [
      { name: VARIABLES.gears, type: 'number', initial: 0 },
      { name: VARIABLES.rings, type: 'number', initial: 0 },
    ],
    activities: [
      {
        id: ACTIVITY.benchTrial,
        name: 'Bench Trial',
        kind: 'puzzle',
        mode: 'modal',
        title: 'The Bench Trial',
        instructions: 'Ada watches from the next bench. Put the repair steps in the right order.',
        widgets: [
          {
            id: 'widget-repair-order',
            type: 'sequence',
            label: 'Repair sequence',
            options: ['Clean the part', 'Oil the part', 'Fit the part'],
          },
        ],
        checks: [
          {
            type: 'sequence',
            widgetId: 'widget-repair-order',
            value: ['Clean the part', 'Oil the part', 'Fit the part'],
          },
        ],
        matchMode: 'all',
        attempts: 2,
        allowRetry: true,
        successText: 'The steps click into place. Ada gives you a rare nod.',
        failureText: 'The order is wrong. A clean part comes first, then oil, then fit.',
      },
    ],
    quests: [
      {
        id: QUEST.clocktower,
        title: 'Wake the clocktower',
        description: 'Find what the old clock needs and decide what the town will hear.',
        initial: 'hidden',
        repeatable: false,
        stages: [
          {
            id: 'stage-find-part',
            title: 'Find a serviceable part',
            text: 'The scrap bin may still hold a cog worth saving.',
            journalEntryId: JOURNAL.goingTrain,
            objectives: [
              {
                id: OBJECTIVES.findCog,
                text: 'Recover a serviceable cog from the workshop scrap bin',
                optional: false,
              },
            ],
            onEnter: [],
            onComplete: [],
          },
          {
            id: 'stage-repair-train',
            title: 'Repair the going train',
            text: 'Clean and oil the cog, then fit it into the clock mechanism.',
            journalEntryId: JOURNAL.roof,
            objectives: [
              {
                id: OBJECTIVES.fitCog,
                text: 'Fit the oiled cog into the clock mechanism',
                optional: false,
              },
            ],
            onEnter: [say('narrator', 'The next step is clear: make the old cog turn cleanly.')],
            onComplete: [],
          },
          {
            id: 'stage-wake-bell',
            title: 'Decide what the bell says',
            text: 'The tower seal opens the bell housing. Ring it, or leave it sleeping.',
            journalEntryId: JOURNAL.bell,
            objectives: [
              {
                id: OBJECTIVES.wakeBell,
                text: 'Use the tower seal at the great bell',
                optional: false,
              },
            ],
            onEnter: [say('narrator', 'Above you, the roof hatch waits. The bell is listening.')],
            onComplete: [],
          },
        ],
        rewards: [
          say('narrator', 'The clocktower quest is complete. Whatever you chose, the tower will remember it.'),
          score(10),
        ],
      },
    ],
    journal: [
      {
        id: JOURNAL.clocktower,
        title: 'The clocktower key',
        text: 'Tobias believes the old tower can be woken before dawn. Find a way inside and see what the clock needs.',
        objective: true,
        initial: true,
      },
      {
        id: JOURNAL.goingTrain,
        title: 'Repair the going train',
        text: 'The clock mechanism is missing a cog. Ada may have a replacement in the workshop.',
        objective: true,
        initial: true,
      },
      {
        id: JOURNAL.roof,
        title: 'Reach the rooftop',
        text: 'The roof hatch opens when the clock train turns.',
        objective: true,
        initial: false,
      },
      {
        id: JOURNAL.bell,
        title: 'Wake the bell',
        text: 'The tower seal fits the bell housing. Decide what the town will hear.',
        objective: false,
        initial: false,
      },
    ],
    rooms,
    characters: [mira, tobias, ada, elowen, tock],
    items,
  };
}
