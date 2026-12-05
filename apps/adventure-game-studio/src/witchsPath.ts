import type {
  Action,
  ActivityDefinition,
  Character,
  DialogTopic,
  Hotspot,
  InteractionSet,
  Item,
  JournalEntry,
  Project,
  QuestDefinition,
  Room,
  Vec,
} from './types';
import { uid } from './ids';
import { emptyInteractions, newCharacter, newItem } from './lib/defaults';
import { characterArt } from './demoAssets';
import {
  academyCourtyardBackground,
  academyEntranceBackground,
  alchemyLabBackground,
  familiarsGardenBackground,
  grandLibraryBackground,
  greenhouseBackground,
  moonwellBackground,
  observatoryBackground,
  spellcraftClassroomBackground,
  witchsPathIcons,
} from './witchsPathArt';

const poly = (...points: [number, number][]): Vec[] => points.map(([x, y]) => ({ x, y }));
const act = (type: Action['type'], props: Record<string, unknown>): Action =>
  ({ id: uid('act'), type, ...props }) as Action;
const say = (speaker: string, text: string): Action => act('say', { speaker, text });
const give = (itemId: string): Action => act('giveItem', { itemId });
const remove = (itemId: string): Action => act('removeItem', { itemId });
const setFlag = (flag: string, value = true): Action => act('setFlag', { flag, value });
const score = (amount: number): Action => act('addScore', { amount });
const goTo = (roomId: string, x: number, y: number): Action => act('goToRoom', { roomId, x, y });
const transition = (style: 'fade' | 'wipe' = 'wipe', ms = 420): Action => act('transition', { style, ms });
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
const completeObjective = (questId: string, objectiveId: string): Action =>
  act('completeObjective', { questId, objectiveId });
const setQuest = (questId: string, state: 'hidden' | 'active' | 'complete' | 'failed'): Action =>
  act('setQuest', { questId, state });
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
const hotspot = (id: string, name: string, points: Vec[], walkTo: Vec, parts: Partial<InteractionSet>): Hotspot => ({
  id,
  name,
  polygon: points,
  walkTo,
  interactions: interactions(parts),
});
const door = (roomId: string, x: number, y: number): Action[] => [transition('wipe'), goTo(roomId, x, y)];

const ROOM = {
  library: 'room-wp-grand-library',
  entrance: 'room-wp-academy-entrance',
  lab: 'room-wp-alchemy-lab',
  classroom: 'room-wp-spellcraft-classroom',
  garden: 'room-wp-familiars-garden',
  greenhouse: 'room-wp-greenhouse',
  courtyard: 'room-wp-academy-courtyard',
  observatory: 'room-wp-observatory',
  moonwell: 'room-wp-moonwell',
};

const CHAR = {
  player: 'char-wp-player',
  thistle: 'char-wp-thistle',
  rowan: 'char-wp-rowan',
  nyx: 'char-wp-nyx',
  pip: 'char-wp-pip',
};

const ITEM = {
  journal: 'item-wp-leather-journal',
  invitation: 'item-wp-academy-invitation',
  translation: 'item-wp-translation-page',
  key: 'item-wp-library-key',
  seal: 'item-wp-academy-seal',
  lantern: 'item-wp-brass-lantern',
  wand: 'item-wp-practice-wand',
  lavender: 'item-wp-lavender',
  moonflower: 'item-wp-moonflower-petals',
  vial: 'item-wp-glass-vial',
  moonstone: 'item-wp-moonstone',
  mushroom: 'item-wp-blue-mushroom',
  ingredients: 'item-wp-potion-ingredients',
  elixir: 'item-wp-elixir-clarity',
  tincture: 'item-wp-familiar-tincture',
  restoration: 'item-wp-restoration-potion',
  wateringCan: 'item-wp-watering-can',
  fullCan: 'item-wp-full-watering-can',
  seed: 'item-wp-golden-seed',
  rune: 'item-wp-rune-fragment',
  map: 'item-wp-academy-map',
  lens: 'item-wp-celestial-lens',
  moonwater: 'item-wp-moonwater',
  spark: 'item-wp-spell-spark',
  whisperwind: 'item-wp-spell-whisperwind',
  identify: 'item-wp-spell-identify',
  nature: 'item-wp-spell-nature',
  starSight: 'item-wp-spell-star-sight',
};

const JOURNAL = {
  library: 'journal-wp-library',
  gate: 'journal-wp-gate',
  alchemy: 'journal-wp-alchemy',
  spellcraft: 'journal-wp-spellcraft',
  nyx: 'journal-wp-nyx',
  greenhouse: 'journal-wp-greenhouse',
  courtyard: 'journal-wp-courtyard',
  pedestals: 'journal-wp-pedestals',
  observatory: 'journal-wp-observatory',
  moonwell: 'journal-wp-moonwell',
  finale: 'journal-wp-finale',
};

const ACTIVITY = {
  index: 'activity-wp-library-index',
  gate: 'activity-wp-academy-gate',
  runes: 'activity-wp-rune-table',
  sundial: 'activity-wp-sundial',
  clock: 'activity-wp-celestial-clock',
  lunarLilies: 'activity-wp-lunar-lilies',
};

const QUEST = {
  library: 'quest-wp-restore-library',
  gate: 'quest-wp-open-gate',
  alchemy: 'quest-wp-learn-alchemy',
  spellcraft: 'quest-wp-learn-spellcraft',
  nyx: 'quest-wp-restore-nyx',
  greenhouse: 'quest-wp-restore-greenhouse',
  pedestals: 'quest-wp-four-pedestals',
  observatory: 'quest-wp-read-heavens',
  moonwell: 'quest-wp-wake-moonwell',
};

const OBJ = {
  talkThistle: 'obj-wp-talk-thistle',
  translation: 'obj-wp-find-translation',
  spark: 'obj-wp-learn-spark',
  index: 'obj-wp-restore-index',
  plaque: 'obj-wp-read-plaque',
  symbols: 'obj-wp-reveal-symbols',
  lantern: 'obj-wp-find-lantern',
  pedestal: 'obj-wp-place-lantern',
  gate: 'obj-wp-open-gate',
  talkRowan: 'obj-wp-talk-rowan',
  recipe: 'obj-wp-find-recipe',
  lavender: 'obj-wp-collect-lavender',
  moonflower: 'obj-wp-collect-moonflower',
  vial: 'obj-wp-find-vial',
  elixir: 'obj-wp-brew-elixir',
  chalkboard: 'obj-wp-read-chalkboard',
  wand: 'obj-wp-take-wand',
  runes: 'obj-wp-arrange-runes',
  whisperwind: 'obj-wp-learn-whisperwind',
  findNyx: 'obj-wp-find-nyx',
  mushroom: 'obj-wp-identify-mushroom',
  moonstone: 'obj-wp-find-moonstone',
  potion: 'obj-wp-brew-familiar-potion',
  restoreNyx: 'obj-wp-restore-nyx',
  talkPip: 'obj-wp-talk-pip',
  branches: 'obj-wp-clear-branches',
  fillCan: 'obj-wp-fill-can',
  water: 'obj-wp-water-moonflower',
  sunflower: 'obj-wp-wake-sunflower',
  courtyardMap: 'obj-wp-read-ancient-map',
  courtyardPedestals: 'obj-wp-examine-pedestals',
  courtyardMessage: 'obj-wp-reveal-elowen-message',
  earthStone: 'obj-wp-find-earth-stone',
  fireStone: 'obj-wp-find-fire-stone',
  waterStone: 'obj-wp-find-water-stone',
  airStone: 'obj-wp-find-air-stone',
  chart: 'obj-wp-read-star-chart',
  clock: 'obj-wp-align-clock',
  telescope: 'obj-wp-use-telescope',
  moonwellRhyme: 'obj-wp-read-lunar-rhyme',
  moonwellLilies: 'obj-wp-align-lunar-lilies',
  moonwellWater: 'obj-wp-touch-moonwell-water',
};

const spell = (name: string, discipline: Item['discipline'], color: string, icon: string, text: string): Item => ({
  ...newItem(name),
  id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-wp`,
  color,
  icon,
  spell: true,
  discipline,
  description: `A ${discipline} spell learned at the academy.`,
  lookText: text,
});

const sparkLessonActions = (): Action[] => [
  say(CHAR.thistle, 'Of course you did. The floating books have been trying to teach someone for years.'),
  say(CHAR.thistle, 'Hold still. A translation is not a language. It is a way of asking to be understood.'),
  give(ITEM.spark),
  setFlag('spark_learned'),
  completeObjective(QUEST.library, OBJ.spark),
  journal(JOURNAL.library),
  say('narrator', 'Thistle touches your forehead with two fingers. A small, bright understanding settles behind your eyes. You have learned Spark of Sight.'),
  score(25),
];

export function migrateWitchsPathProject(project: Project): void {
  if (!project || !Array.isArray(project.characters)) return;
  const isWitchsPath =
    project.rooms.some((room) => room && typeof room.id === 'string' && room.id.startsWith('room-wp-')) ||
    project.characters.some((character) => character && character.id === CHAR.thistle);
  if (!isWitchsPath) return;

  const thistle = project.characters.find((character) => character && character.id === CHAR.thistle);
  if (thistle) {
    if (!thistle.interactions) thistle.interactions = { look: [], interact: [], talk: [], use: {} };
    if (!thistle.interactions.use) thistle.interactions.use = {};
    if (!thistle.interactions.use[ITEM.translation]) {
      thistle.interactions.use[ITEM.translation] = [
        ifFlag(
          'spark_learned',
          true,
          [say(CHAR.thistle, 'You already carry Spark of Sight. Keep the page; it may still be useful.')],
          [
            say('narrator', 'You hold out the torn translation page. Thistle takes it, turns it toward the candlelight, and nods once.'),
            ...sparkLessonActions(),
          ],
        ),
      ];
    }
  }

  const objective = project.quests
    ?.find((quest) => quest.id === QUEST.library)
    ?.stages?.find((stage) => stage.id === 'stage-wp-library')
    ?.objectives?.find((entry) => entry.id === OBJ.spark);
  if (objective) {
    objective.hint =
      'Bring the translation page to Thistle: talk to her about it, or select the page and use it on her.';
  }
}

export function createWitchsPathProject(): Project {
  const icons = witchsPathIcons();
  const libraryBg = grandLibraryBackground();
  const entranceBg = academyEntranceBackground();
  const labBg = alchemyLabBackground();
  const classroomBg = spellcraftClassroomBackground();
  const gardenBg = familiarsGardenBackground();
  const greenhouseBg = greenhouseBackground();
  const courtyardBg = academyCourtyardBackground();
  const observatoryBg = observatoryBackground();
  const moonwellBg = moonwellBackground();

  const playerArt = characterArt('witch-player', {
    skin: '#d9a37e',
    shirt: '#6b4a8f',
    hair: '#5a2f2a',
    accent: '#f0c46a',
    coat: '#2c2138',
    style: 'long',
  });
  const thistleArt = characterArt('thistle', {
    skin: '#c98f70',
    shirt: '#5a4a7a',
    hair: '#d7d2c8',
    accent: '#c9a24a',
    coat: '#3a2d4a',
    style: 'bun',
  });
  const rowanArt = characterArt('rowan-professor', {
    skin: '#b97d5a',
    shirt: '#3f6b5a',
    hair: '#3a2a20',
    accent: '#7fe3d4',
    coat: '#243b35',
    style: 'bob',
  });
  const nyxArt = characterArt('nyx', {
    skin: '#2a2330',
    shirt: '#2a2330',
    hair: '#191620',
    accent: '#c4a7ff',
    coat: '#191620',
    style: 'cat',
  });
  const pipArt = characterArt('pip', {
    skin: '#b6d6a2',
    shirt: '#5d8a58',
    hair: '#7aa85e',
    accent: '#f0d27d',
    coat: '#38533c',
    style: 'short',
  });

  const items: Item[] = [
    {
      ...newItem('Leather Journal'),
      id: ITEM.journal,
      startInInventory: true,
      color: '#a87c55',
      icon: icons.journal,
      description: 'A worn journal with blank pages and a brass clasp.',
      lookText: 'The first page reads: “A witch is not what she knows. She is what she notices.” The rest is waiting for you.',
    },
    {
      ...newItem('Academy Invitation'),
      id: ITEM.invitation,
      startInInventory: true,
      color: '#d8c7a4',
      icon: icons.invitation,
      description: 'A letter sealed with violet wax, inviting you to an academy that should not exist.',
      lookText: 'The ink is silver. It says: “The gate remembers you. Come before the next full moon.”',
    },
    {
      ...newItem('Torn Translation Page'),
      id: ITEM.translation,
      color: '#e6dcc2',
      icon: icons.translationPage,
      description: 'A page of old script with a key to reading the library’s oldest book.',
      lookText: 'The page translates five symbols: Moon, Eye, Flame, Leaf, Key. At the bottom: “Above, within, between, below, at the door.”',
    },
    {
      ...newItem('Library Key'),
      id: ITEM.key,
      color: '#e3c47a',
      icon: icons.libraryKey,
      description: 'A brass key warm from the restored index.',
      lookText: 'The key has five tiny notches, one for each symbol on the index. It opens the academy’s inner doors.',
    },
    {
      ...newItem('Academy Seal'),
      id: ITEM.seal,
      color: '#d7b06a',
      icon: icons.academySeal,
      description: 'A bronze seal bearing the academy’s five-pointed leaf.',
      lookText: 'The seal is heavier than it looks. On the back: “Knowledge opens. Wisdom lights.”',
    },
    {
      ...newItem('Brass Lantern'),
      id: ITEM.lantern,
      color: '#d7b06a',
      icon: icons.academySeal,
      description: 'A small brass lantern, dented but still able to hold a flame.',
      lookText: 'The glass is cracked, but the wick is dry and intact. It would fit the empty pedestal by the gate.',
    },
    {
      ...newItem('Practice Wand'),
      id: ITEM.wand,
      color: '#8a6b9a',
      icon: icons.practiceWand,
      description: 'A plain practice wand with a chip of violet crystal at the tip.',
      lookText: 'The wand is balanced for a beginner. A small label reads: “Intention before motion.”',
    },
    {
      ...newItem('Lavender'),
      id: ITEM.lavender,
      color: '#9b7fbf',
      icon: icons.lavender,
      description: 'A bundle of dried lavender from Rowan’s cabinet.',
      lookText: 'Lavender for calm and clear thinking. It smells like a window opened after rain.',
    },
    {
      ...newItem('Moonflower Petals'),
      id: ITEM.moonflower,
      color: '#e7e8ff',
      icon: icons.moonflower,
      description: 'Pale petals that only unfold after sunset.',
      lookText: 'The petals are cool and faintly luminous. They taste of dew and distant stars.',
    },
    {
      ...newItem('Glass Vial'),
      id: ITEM.vial,
      color: '#b8d6d2',
      icon: icons.glassVial,
      description: 'A clean glass vial with a cork stopper.',
      lookText: 'A good vial. Nothing clings to the glass, which means it has never held anything that wanted to stay.',
    },
    {
      ...newItem('Moonstone'),
      id: ITEM.moonstone,
      color: '#9db4ff',
      icon: icons.moonstone,
      description: 'A smooth blue stone that holds the cool of the night sky.',
      lookText: 'A moonstone, pale as breath on glass. When you close your hand around it, your pulse slows.',
    },
    {
      ...newItem('Blue-Spotted Mushroom'),
      id: ITEM.mushroom,
      color: '#7b4b8a',
      icon: icons.mushroom,
      description: 'A small mushroom with blue spots and a silver stem.',
      lookText: 'The blue spots glow faintly when you tilt it. This is the one the garden is offering.',
    },
    {
      ...newItem('Potion Ingredients'),
      id: ITEM.ingredients,
      color: '#9b7fbf',
      icon: icons.potionIngredients,
      description: 'Lavender and moonflower petals, crushed together.',
      lookText: 'The mixture smells of sleep and clear water. It is ready for the cauldron.',
    },
    {
      ...newItem('Elixir of Clarity'),
      id: ITEM.elixir,
      color: '#c4a7ff',
      icon: icons.elixir,
      description: 'A violet elixir that sharpens the edges of the world.',
      lookText: 'The elixir is clear enough to see the bottom of the vial. One sip would make a lie impossible to ignore.',
    },
    {
      ...newItem('Familiar Tincture'),
      id: ITEM.tincture,
      color: '#7fe3d4',
      icon: icons.restorationPotion,
      description: 'A mushroom tincture, ready to be finished at the cauldron.',
      lookText: 'The tincture is cool and smells of moss. A moonstone would give it a way back to the sky.',
    },
    {
      ...newItem('Familiar Restoration Potion'),
      id: ITEM.restoration,
      color: '#4fd1c5',
      icon: icons.restorationPotion,
      description: 'A bright green potion that hums when held.',
      lookText: 'The potion glows from within. It is meant for a small creature who has lost the thread of magic.',
    },
    {
      ...newItem('Watering Can'),
      id: ITEM.wateringCan,
      color: '#7a8b86',
      icon: icons.wateringCan,
      description: 'A tin watering can, empty and slightly dented.',
      lookText: 'The can is old but sound. It will need water before it can wake anything.',
    },
    {
      ...newItem('Full Watering Can'),
      id: ITEM.fullCan,
      color: '#8adacf',
      icon: icons.wateringCan,
      description: 'A watering can full of fountain water.',
      lookText: 'The water catches the light. It looks like it remembers being rain.',
    },
    {
      ...newItem('Golden Seed'),
      id: ITEM.seed,
      color: '#e3b44d',
      icon: icons.goldenSeed,
      description: 'A warm golden seed from the heart of the sunflower.',
      lookText: 'The seed is warm and alive. Pip says it remembers every spring the greenhouse has ever seen.',
    },
    {
      ...newItem('Rune Fragment'),
      id: ITEM.rune,
      color: '#9b8f7e',
      icon: icons.runeFragment,
      description: 'A fragment of stone marked with a wind rune.',
      lookText: 'The rune is worn smooth. It hums when you breathe on it.',
    },
    {
      ...newItem('Academy Map'),
      id: ITEM.map,
      color: '#d8c7a4',
      icon: icons.academyMap,
      description: 'A brittle map of the academy grounds, marked with four empty sockets.',
      lookText: 'The map shows the courtyard fountain, the Observatory above it, and four pedestals around the water. In the margin: “The stones remember the corners of the world.”',
    },
    {
      ...newItem('Celestial Lens'),
      id: ITEM.lens,
      color: '#9db4ff',
      icon: icons.celestialLens,
      description: 'A silver lens ground from a shard of moonlit glass.',
      lookText: 'The lens is cool and perfectly clear. Hold it up and the room’s candlelight breaks into three small stars.',
    },
    {
      ...newItem('Vial of Moonwater'),
      id: ITEM.moonwater,
      color: '#b9d5ff',
      icon: icons.moonwater,
      description: 'A glass vial of water from the woken Moonwell, bright as a held breath.',
      lookText: 'The water is silver at the edges and dark at the center. It does not reflect your face; it reflects the night sky above the academy.',
    },
    {
      ...spell('Spark of Sight', 'divination', '#c4a7ff', icons.spellSpark, 'A simple divination spell. It reveals hidden marks and opens things that are waiting to be seen.'),
      id: ITEM.spark,
    },
    {
      ...spell('Whisperwind', 'elemental', '#9fe3d8', icons.spellWind, 'A beginning elemental spell. It moves light objects and asks the air to carry a message.'),
      id: ITEM.whisperwind,
    },
    {
      ...spell('Identify Ingredient', 'alchemy', '#c4a7ff', icons.spellIdentify, 'An alchemy spell. It reveals what a plant, stone or mushroom is meant to do.'),
      id: ITEM.identify,
    },
    {
      ...spell('Speak with Nature', 'spiritcraft', '#9fc6a4', icons.spellNature, 'A spiritcraft spell. It lets you hear the slow thoughts of plants and the quick thoughts of creatures.'),
      id: ITEM.nature,
    },
    {
      ...spell('Star Sight', 'divination', '#b9d5ff', icons.spellStar, 'A divination spell. It finds the pattern inside scattered light and reads what the sky remembers.'),
      id: ITEM.starSight,
    },
  ];

  const libraryActivity: ActivityDefinition = {
    id: ACTIVITY.index,
    name: 'The Library Index',
    kind: 'puzzle',
    mode: 'modal',
    title: 'Five Symbols, One Order',
    instructions:
      'The index has five empty settings. The translation page gives the order: Moon above, Eye within, Flame between, Leaf below, Key at the door. Put the symbols in that order.',
    widgets: [
      {
        id: 'index-symbols',
        type: 'sequence',
        label: 'Symbols',
        options: ['Moon', 'Eye', 'Flame', 'Leaf', 'Key'],
      },
    ],
    checks: [
      { type: 'sequence', widgetId: 'index-symbols', value: ['Moon', 'Eye', 'Flame', 'Leaf', 'Key'] },
    ],
    matchMode: 'all',
    attempts: 3,
    allowRetry: true,
    successText:
      'The settings click into place. The index unfolds like a paper flower, and every book in the library turns a page at once.',
    failureText:
      'The symbols dim. The index is patient, but it is not convinced. Read the translation page again and start from the moon.',
  };

  const gateActivity: ActivityDefinition = {
    id: ACTIVITY.gate,
    name: 'The Academy Gate',
    kind: 'puzzle',
    mode: 'modal',
    title: 'Knowledge Opens; Wisdom Lights',
    instructions:
      'The plaque reads: “Knowledge opens the way; wisdom lights the path.” The left statue carries the mark of Knowledge. The right carries Wisdom. Set the gate in the order the sentence gives.',
    widgets: [
      {
        id: 'gate-symbols',
        type: 'sequence',
        label: 'Gate symbols',
        options: ['Knowledge', 'Wisdom'],
      },
    ],
    checks: [{ type: 'sequence', widgetId: 'gate-symbols', value: ['Knowledge', 'Wisdom'] }],
    matchMode: 'all',
    attempts: 3,
    allowRetry: true,
    successText:
      'The lanterns answer. One after the other, the statues lift their heads, and the gate opens onto a path that smells of rain and old stone.',
    failureText: 'The lanterns gutter. The gate has not forgotten the sentence. Try again, beginning with what opens.',
  };

  const runeActivity: ActivityDefinition = {
    id: ACTIVITY.runes,
    name: 'The Rune Table',
    kind: 'puzzle',
    mode: 'modal',
    title: 'The Four Elements',
    instructions:
      'The classroom mural shows a circle: earth at the root, water in the cup, air above the leaf, fire at the crown. Place the four runes in the order the mural gives, from root to crown.',
    widgets: [
      {
        id: 'rune-order',
        type: 'sequence',
        label: 'Elemental runes',
        options: ['Earth', 'Water', 'Air', 'Fire'],
      },
    ],
    checks: [{ type: 'sequence', widgetId: 'rune-order', value: ['Earth', 'Water', 'Air', 'Fire'] }],
    matchMode: 'all',
    attempts: 3,
    allowRetry: true,
    successText:
      'The runes turn under your fingers. The chalkboard fills with a sentence you did not write: “Ask the air, and it will answer.”',
    failureText: 'The runes slide out of alignment. The mural waits, patient as stone. Begin at the root.',
  };

  const sundialActivity: ActivityDefinition = {
    id: ACTIVITY.sundial,
    name: 'The Broken Sundial',
    kind: 'puzzle',
    mode: 'modal',
    title: 'Follow the Sun',
    instructions:
      'The ancient map gives a rhyme for the dial: “Born in the east, climbs to the south, dies in the west, waits in the north.” Set the four directions in the order the sun travels.',
    widgets: [
      {
        id: 'sundial-directions',
        type: 'sequence',
        label: 'Sundial directions',
        options: ['East', 'South', 'West', 'North'],
      },
    ],
    checks: [{ type: 'sequence', widgetId: 'sundial-directions', value: ['East', 'South', 'West', 'North'] }],
    matchMode: 'all',
    attempts: 3,
    allowRetry: true,
    successText:
      'The dial turns. Its shadow crosses the fountain, and a seam of pale light opens in the stone beneath the water.',
    failureText:
      'The dial shivers and returns to its old position. Start where the sun is born.',
  };

  const clockActivity: ActivityDefinition = {
    id: ACTIVITY.clock,
    name: 'The Celestial Clock',
    kind: 'puzzle',
    mode: 'modal',
    title: 'Three Winter Stars',
    instructions:
      'The constellation mural shows the winter path: the Crown first, the Cup second, the Key last. The star chart adds: “The crown guides, the cup holds, the key opens.” Set the three rings in that order.',
    widgets: [
      {
        id: 'celestial-order',
        type: 'sequence',
        label: 'Celestial rings',
        options: ['Crown', 'Cup', 'Key', 'Wanderer'],
      },
    ],
    checks: [{ type: 'sequence', widgetId: 'celestial-order', value: ['Crown', 'Cup', 'Key'] }],
    matchMode: 'all',
    attempts: 3,
    allowRetry: true,
    successText:
      'The rings settle with a sound like a held breath released. The telescope swings toward the east window and stops on three bright stars.',
    failureText:
      'The rings drift apart. The mural has not changed. Look for the crown before the cup.',
  };

  const lunarLilyActivity: ActivityDefinition = {
    id: ACTIVITY.lunarLilies,
    name: 'The Lunar Lilies',
    kind: 'puzzle',
    mode: 'modal',
    title: 'Four Phases, One Well',
    instructions:
      'The inscription reads: “Dark seeds sleep. A silver sliver wakes them. The whole face opens them. The last silver closes the circle.” Set the four lily cups to that order of moon phases.',
    widgets: [
      {
        id: 'lily-phases',
        type: 'sequence',
        label: 'Lunar lily phases',
        options: ['Waxing Crescent', 'Full Moon', 'New Moon', 'Waning Crescent'],
      },
    ],
    checks: [
      {
        type: 'sequence',
        widgetId: 'lily-phases',
        value: ['New Moon', 'Waxing Crescent', 'Full Moon', 'Waning Crescent'],
      },
    ],
    matchMode: 'all',
    attempts: 3,
    allowRetry: true,
    successText:
      'The four cups fill with moonlight. Pale lilies unfold one after another, and the well answers with a sound like a tide coming in.',
    failureText:
      'The lilies fold shut. The silver inscription waits. Begin in darkness, before the first sliver.',
  };

  const roomLibrary: Room = {
    id: ROOM.library,
    name: 'Chapter One — The Grand Library',
    description: 'An impossible library of spiral stairs, floating books and candlelight that has waited a long time for a reader.',
    background: libraryBg,
    placeholder: '#1a1224',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([24, 300], [616, 300], [616, 354], [24, 354])],
    walkBehind: [{ polygon: poly([236, 256], [454, 256], [454, 330], [236, 330]), baseline: 330 }],
    playerStart: { x: 320, y: 332 },
    onEnter: [
      ifFlag('wp_intro_seen', false, [
        say('narrator', 'The invitation led you through a forest that did not appear on any map. Now you stand in a library that is much larger inside than the ruin outside.'),
        say(CHAR.thistle, 'You are late. Or early. With the academy in this state, it is hard to tell the difference.'),
        say('narrator', 'An elderly woman in a violet robe watches you from behind a desk stacked with books. A staff of twisted branches leans against her chair.'),
        setFlag('wp_intro_seen'),
      ], []),
    ],
    hotspots: [
      hotspot('hs-wp-desk', 'Thistle’s Desk', poly([236, 258], [454, 258], [454, 330], [236, 330]), { x: 344, y: 340 }, {
        look: [say('narrator', 'The desk is a small island of order: a candle, a cup of cold tea, three stacks of books, and a brass index with five empty settings.')],
        interact: [say('narrator', 'Thistle taps the desk with one finger. “Books first. Questions after. Or questions first, if they are good ones.”')],
      }),
      hotspot('hs-wp-index', 'Library Index', poly([300, 230], [356, 230], [356, 268], [300, 268]), { x: 328, y: 338 }, {
        look: [say('narrator', 'A brass device with five empty settings, each shaped like a different symbol. It is connected to every shelf by thin lines of light.')],
        use: {
          [ITEM.spark]: [
            ifFlag('spark_learned', true, [
              ifFlag('index_restored', true, [say('narrator', 'The index is already awake. Its five symbols turn slowly, keeping the library in order.')], [
                openActivity(ACTIVITY.index, [
                  setFlag('index_restored'),
                  completeObjective(QUEST.library, OBJ.index),
                  journal(JOURNAL.library, 'complete'),
                  say('narrator', 'The index opens. A brass key slides out of a hidden drawer, warm from the working magic.'),
                  score(25),
                ], [say('narrator', 'The symbols blur. The index is waiting for the order on the translation page.')], [say('narrator', 'The index dims, but does not sleep.')]),
              ]),
            ], [say('narrator', 'You have no spell to wake it with. Thistle may know one.')]),
          ],
        },
      }),
      hotspot('hs-wp-spellbook', 'Ancient Spellbook', poly([384, 244], [448, 244], [448, 274], [384, 274]), { x: 416, y: 338 }, {
        look: [say('narrator', 'A black book bound in something that is not leather. The title is written in a script that rearranges itself when you look away.')],
        interact: [
          ifFlag('translation_found', true, [
            say('narrator', 'With the translation page in hand, the title resolves: “On the Order of Small Things.” The first page describes intention, symbol and energy.'),
            setFlag('spellbook_read'),
          ], [say('narrator', 'The book is written in an unknown language. You will need a translation before it will make sense.')]),
        ],
        use: {
          [ITEM.translation]: [
            say('narrator', 'You lay the torn page beside the book. The symbols on both pages turn toward each other like plants toward the sun.'),
            setFlag('spellbook_read'),
            say('narrator', 'The book’s first lesson is simple: a spell is intention, symbol and energy. The second lesson is not: the library index must be set in the order Moon, Eye, Flame, Leaf, Key.'),
          ],
        },
      }),
      hotspot('hs-wp-floating-book', 'Floating Book', poly([190, 70], [250, 70], [250, 110], [190, 110]), { x: 220, y: 334 }, {
        look: [say('narrator', 'A thin book drifts above the shelves, turning slowly. A torn page hangs from its binding like a loose feather.')],
        interact: [
          ifFlag('translation_found', true, [say('narrator', 'The book has settled now that its missing page is safe in your journal.')], [
            say('narrator', 'You catch the loose page. It is a translation key, copied in a careful hand.'),
            give(ITEM.translation),
            setFlag('translation_found'),
            completeObjective(QUEST.library, OBJ.translation),
            score(10),
          ]),
        ],
      }),
      hotspot('hs-wp-noticeboard', 'Academy Noticeboard', poly([24, 58], [126, 58], [126, 138], [24, 138]), { x: 80, y: 332 }, {
        look: [say('narrator', 'The notices are years old. One reads: “All students are reminded that the academy gate answers to Knowledge first and Wisdom second.” Another reads: “Do not feed the floating books.”')],
        interact: [say('narrator', 'A faded sketch shows two statues holding lanterns. Beneath it: “The left remembers. The right reveals.”')],
      }),
      hotspot('hs-wp-fireplace', 'Fireplace', poly([496, 250], [610, 250], [610, 340], [496, 340]), { x: 552, y: 344 }, {
        look: [say('narrator', 'The fire is small and precise, as if someone has told it exactly how much warmth the room can afford.')],
        interact: [say('narrator', 'You warm your hands. The flames lean toward you, curious but polite.')],
      }),
      hotspot('hs-wp-door-entrance', 'Academy Door', poly([564, 146], [630, 146], [630, 302], [564, 302]), { x: 594, y: 338 }, {
        look: [say('narrator', 'The door to the entrance hall is bound in iron and old ivy. It does not look willing to open for just anyone.')],
        interact: [
          ifFlag('library_open', true, [...door(ROOM.entrance, 320, 334)], [say('narrator', 'The door is sealed. The library index is the lock. Restore it first.')]),
        ],
      }),
      hotspot('hs-wp-door-alchemy', 'Oak Door', poly([14, 146], [72, 146], [72, 280], [14, 280]), { x: 46, y: 334 }, {
        look: [say('narrator', 'A low oak door smells of sulfur, mint and something sweetly burning. The alchemy laboratory, perhaps.')],
        interact: [
          ifFlag('library_open', true, [...door(ROOM.lab, 320, 334)], [say('narrator', 'The door is sealed until the library index is restored.')]),
        ],
      }),
      hotspot('hs-wp-stair-classroom', 'Spiral Stair', poly([78, 116], [208, 116], [208, 264], [78, 264]), { x: 150, y: 338 }, {
        look: [say('narrator', 'The spiral stair climbs into a ceiling that should not be high enough to hold it. Somewhere above, chalk taps against a board.')],
        interact: [
          ifFlag('library_open', true, [...door(ROOM.classroom, 320, 334)], [say('narrator', 'The stair refuses to carry you until the library’s order is restored.')]),
        ],
      }),
    ],
  };

  const roomEntrance: Room = {
    id: ROOM.entrance,
    name: 'Chapter One — The Academy Entrance',
    description: 'A grand stone gate under a bruised sunset, guarded by two statues and a plaque that remembers more than it says.',
    background: entranceBg,
    placeholder: '#2b2438',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([18, 300], [622, 300], [622, 354], [18, 354])],
    walkBehind: [{ polygon: poly([252, 100], [390, 100], [390, 260], [252, 260]), baseline: 260 }],
    playerStart: { x: 320, y: 334 },
    onEnter: [
      setQuest(QUEST.gate, 'active'),
      ifFlag('wp_entrance_seen', false, [
        say('narrator', 'The entrance hall opens onto a gate that has not been opened in years. Vines hold the iron like careful fingers. Two statues wait on either side, their lanterns dark.'),
        say('narrator', 'A plaque is set into the ground before the gate. The path beyond is hidden by a shimmer of old magic.'),
        setFlag('wp_entrance_seen'),
      ], []),
    ],
    hotspots: [
      hotspot('hs-wp-gate', 'Academy Gate', poly([250, 100], [390, 100], [390, 260], [250, 260]), { x: 320, y: 338 }, {
        look: [say('narrator', 'The gate is iron and thorn and stubbornness. A keyhole shaped like a leaf waits at its center. Two lantern brackets stand empty above it.')],
        interact: [
          ifFlag('academy_gate_opened', true, [
            say('narrator', 'The gate stands open. Beyond it, a moonlit courtyard waits around a dry fountain and four empty pedestals.'),
            ...door(ROOM.courtyard, 320, 342),
          ], [say('narrator', 'The gate does not move. The plaque and the statues are trying to tell you something.')]),
        ],
      }),
      hotspot('hs-wp-plaque', 'Stone Plaque', poly([288, 262], [352, 262], [352, 296], [288, 296]), { x: 320, y: 338 }, {
        look: [say('narrator', 'The plaque is worn smooth by weather, but the letters are deep: “Knowledge opens the way; wisdom lights the path.”')],
        interact: [
          say('narrator', 'You trace the words. Knowledge opens. Wisdom lights. The left statue carries a book. The right carries a lantern.'),
          setFlag('plaque_read'),
          completeObjective(QUEST.gate, OBJ.plaque),
          score(5),
        ],
      }),
      hotspot('hs-wp-left-statue', 'Left Statue', poly([136, 208], [198, 208], [198, 320], [136, 320]), { x: 166, y: 338 }, {
        look: [say('narrator', 'A stone figure holds a closed book. Its face is worn away, but its hands are certain.')],
        use: {
          [ITEM.spark]: [
            say('narrator', 'Spark of Sight runs over the stone. A symbol appears on the book: an open eye above a page.'),
            setFlag('statues_seen'),
            completeObjective(QUEST.gate, OBJ.symbols),
            score(10),
          ],
        },
        interact: [say('narrator', 'The statue is warm at the base. Whatever magic is left in it is listening.')],
      }),
      hotspot('hs-wp-right-statue', 'Right Statue', poly([448, 208], [510, 208], [510, 320], [448, 320]), { x: 478, y: 338 }, {
        look: [say('narrator', 'A stone figure holds a lantern. The glass is dark, but there is no crack in it.')],
        use: {
          [ITEM.spark]: [
            say('narrator', 'Spark of Sight catches on a hidden mark: a flame inside a circle. Wisdom lights the path.'),
            setFlag('statues_seen'),
            completeObjective(QUEST.gate, OBJ.symbols),
            score(10),
          ],
        },
        interact: [say('narrator', 'The statue’s lantern is empty. It would need a flame, or something that remembers one.')],
      }),
      hotspot('hs-wp-broken-lantern', 'Broken Lantern', poly([520, 286], [560, 286], [560, 330], [520, 330]), { x: 540, y: 338 }, {
        look: [say('narrator', 'A small brass lantern lies in the ivy. The glass is cracked, but the wick is dry and intact.')],
        interact: [
          ifFlag('lantern_found', true, [say('narrator', 'The lantern is already in your satchel.')], [
            say('narrator', 'You pick up the lantern. It is lighter than it should be, as if it is waiting to be filled with something more than oil.'),
            give(ITEM.lantern),
            setFlag('lantern_found'),
            completeObjective(QUEST.gate, OBJ.lantern),
            score(5),
          ]),
        ],
      }),
      hotspot('hs-wp-pedestal', 'Stone Pedestal', poly([570, 270], [622, 270], [622, 330], [570, 330]), { x: 590, y: 338 }, {
        look: [say('narrator', 'A small pedestal with a lantern-shaped hollow. It sits between the gate and the right statue, exactly where a light should go.')],
        use: {
          [ITEM.lantern]: [
            ifFlag('lantern_placed', true, [say('narrator', 'The lantern is already in place, still warm.')], [
              remove(ITEM.lantern),
              say('narrator', 'The lantern fits. The moment it settles, the glass knits itself together and a small flame appears inside.'),
              setFlag('lantern_placed'),
              completeObjective(QUEST.gate, OBJ.pedestal),
              score(10),
            ]),
          ],
        },
        interact: [
          ifFlag('lantern_placed', true, [
            ifFlag('statues_seen', true, [
              ifFlag('academy_gate_opened', true, [
                say('narrator', 'The gate is open. The lanterns burn steady.'),
              ], [
                openActivity(ACTIVITY.gate, [
                  setFlag('academy_gate_opened'),
                  completeObjective(QUEST.gate, OBJ.gate),
                  journal(JOURNAL.gate, 'complete'),
                  say('narrator', 'The gate opens. A bronze seal falls from the lock into your hand.'),
                  score(25),
                ], [say('narrator', 'The symbols reset. The gate is still waiting.')], [say('narrator', 'The gate waits.')]),
              ]),
            ], [say('narrator', 'The lantern is lit, but you have not yet read the symbols on the statues. Cast Spark of Sight on them.')]),
          ], [say('narrator', 'The pedestal is empty. It needs a lantern before the gate will listen.')]),
        ],
      }),
      hotspot('hs-wp-ivy', 'Ivy-Covered Wall', poly([20, 150], [150, 150], [150, 280], [20, 280]), { x: 82, y: 338 }, {
        look: [say('narrator', 'The ivy is thick and dark, but beneath it you can see old carvings: students, animals, and a five-pointed leaf.')],
        interact: [say('narrator', 'You pull a little ivy aside. The stone is warm. The academy is still awake under all this green.')],
      }),
      hotspot('hs-wp-path-garden', 'Path to the Gardens', poly([590, 320], [640, 320], [640, 360], [590, 360]), { x: 614, y: 342 }, {
        look: [say('narrator', 'A side path curves around the gate, toward the smell of wet moss and night flowers.')],
        interact: [
          ifFlag('library_open', true, [...door(ROOM.garden, 320, 334)], [say('narrator', 'The path is closed by the same old magic as the gate. The library index must be restored first.')]),
        ],
      }),
      hotspot('hs-wp-back-library', 'Library Path', poly([0, 308], [76, 308], [76, 360], [0, 360]), { x: 34, y: 342 }, {
        look: [say('narrator', 'The way back to the library. Warm candlelight spills under the door.')],
        interact: [...door(ROOM.library, 560, 332)],
      }),
    ],
  };

  const roomLab: Room = {
    id: ROOM.lab,
    name: 'Chapter One — The Alchemy Laboratory',
    description: 'A green-glass laboratory of bubbling cauldrons, bottled light and a professor who talks to her potions.',
    background: labBg,
    placeholder: '#102a2a',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([18, 302], [622, 302], [622, 354], [18, 354])],
    walkBehind: [
      { polygon: poly([292, 268], [390, 268], [390, 326], [292, 326]), baseline: 326 },
      { polygon: poly([34, 234], [228, 234], [228, 300], [34, 300]), baseline: 300 },
    ],
    playerStart: { x: 320, y: 334 },
    onEnter: [
      setQuest(QUEST.alchemy, 'active'),
      ifFlag('wp_lab_seen', false, [
        say('narrator', 'The laboratory smells of rain, sulfur and something sweetly burning. A woman in a green coat is telling a cauldron to be patient.'),
        say(CHAR.rowan, 'No, no, no. You are not ready. You have not even been properly stirred. Do not look at me like that.'),
        setFlag('wp_lab_seen'),
      ], []),
    ],
    hotspots: [
      hotspot('hs-wp-cauldron', 'Bubbling Cauldron', poly([292, 268], [390, 268], [390, 326], [292, 326]), { x: 340, y: 342 }, {
        look: [say('narrator', 'The cauldron is old iron, brimming with violet water. It smells of clarity and mild danger.')],
        interact: [
          ifFlag('elixir_brewed', true, [say('narrator', 'The cauldron is clean and quiet. Rowan has already scrubbed it twice.')], [
            ifItem(ITEM.ingredients, [
              choice('The crushed lavender and moonflower are ready. Brew the Elixir of Clarity?', [
                ['Brew the elixir', [
                  remove(ITEM.ingredients),
                  give(ITEM.elixir),
                  setFlag('elixir_brewed'),
                  completeObjective(QUEST.alchemy, OBJ.elixir),
                  journal(JOURNAL.alchemy, 'complete'),
                  say('narrator', 'The cauldron turns from violet to clear. The elixir smells like a window opening in a closed room.'),
                  score(25),
                ]],
                ['Not yet', [say('narrator', 'The cauldron keeps its heat. The ingredients wait in your hand.')]],
              ]),
            ], [say('narrator', 'The water is clear and patient. It wants crushed lavender and moonflower petals, not loose handfuls.')]),
          ]),
        ],
        use: {
          [ITEM.ingredients]: [
            ifFlag('elixir_brewed', false, [
              remove(ITEM.ingredients),
              give(ITEM.elixir),
              setFlag('elixir_brewed'),
              completeObjective(QUEST.alchemy, OBJ.elixir),
              journal(JOURNAL.alchemy, 'complete'),
              say('narrator', 'The cauldron turns from violet to clear. Rowan makes a small, satisfied noise.'),
              score(25),
            ], [say('narrator', 'The elixir is already brewed. The cauldron is resting.')]),
          ],
          [ITEM.tincture]: [
            ifFlag('restoration_brewed', false, [
              remove(ITEM.tincture),
              give(ITEM.restoration),
              setFlag('restoration_brewed'),
              completeObjective(QUEST.nyx, OBJ.potion),
              say('narrator', 'The tincture takes on a green-gold shimmer. A familiar restoration potion, ready for Nyx.'),
              score(20),
            ], [say('narrator', 'The restoration potion is already finished. It hums softly in your satchel.')]),
          ],
        },
        talk: [say('narrator', 'The cauldron burbles. It sounds like a very old woman clearing her throat.')],
      }),
      hotspot('hs-wp-worktable', 'Worktable', poly([34, 234], [228, 234], [228, 300], [34, 300]), { x: 118, y: 338 }, {
        look: [say('narrator', 'A mortar and pestle, a recipe book with half its pages missing, and a loose sheet trapped beneath the mortar.')],
        interact: [
          ifFlag('recipe_found', true, [say('narrator', 'The loose page is already tucked into your journal. The recipe is simple enough to remember.')], [
            say('narrator', 'You lift the mortar and find a loose page. It reads: “Lavender first, then moonflower. Crush. Steep. Stir three times.”'),
            setFlag('recipe_found'),
            completeObjective(QUEST.alchemy, OBJ.recipe),
            score(10),
          ]),
        ],
        use: {
          [ITEM.lavender]: [say('narrator', 'Rowan would prefer you crush the lavender in the mortar, not on her clean table.')],
        },
      }),
      hotspot('hs-wp-cabinet', 'Ingredient Cabinet', poly([470, 214], [620, 214], [620, 320], [470, 320]), { x: 544, y: 340 }, {
        look: [say('narrator', 'A cabinet of labeled jars. Most labels are in Rowan’s handwriting; a few are in a script that looks like it was written by the jars themselves.')],
        interact: [
          ifFlag('lavender_taken', true, [say('narrator', 'The lavender jar is empty. A faint purple dust remains at the bottom.')], [
            say('narrator', 'You take a bundle of dried lavender. It smells like a window opened after rain.'),
            give(ITEM.lavender),
            setFlag('lavender_taken'),
            completeObjective(QUEST.alchemy, OBJ.lavender),
            score(5),
          ]),
        ],
      }),
      hotspot('hs-wp-potion-rack', 'Potion Rack', poly([470, 54], [620, 54], [620, 176], [470, 176]), { x: 550, y: 338 }, {
        look: [say('narrator', 'Rows of bottles catch the green light. One jar holds moonflower petals, pale as a handful of moonlight.')],
        interact: [
          ifFlag('moonflower_taken', true, [say('narrator', 'The moonflower jar is closed tight. Its petals still glow faintly.')], [
            say('narrator', 'You take a small measure of moonflower petals. They are cool and faintly luminous.'),
            give(ITEM.moonflower),
            setFlag('moonflower_taken'),
            completeObjective(QUEST.alchemy, OBJ.moonflower),
            score(5),
          ]),
        ],
      }),
      hotspot('hs-wp-drawer', 'Locked Drawer', poly([496, 276], [594, 276], [594, 312], [496, 312]), { x: 540, y: 342 }, {
        look: [say('narrator', 'A shallow drawer sticks slightly open. Something glass glints inside.')],
        interact: [
          ifFlag('vial_taken', true, [say('narrator', 'The drawer is empty now. It still sticks.')], [
            say('narrator', 'You ease the drawer open and take a clean glass vial.'),
            give(ITEM.vial),
            setFlag('vial_taken'),
            completeObjective(QUEST.alchemy, OBJ.vial),
            score(5),
          ]),
        ],
      }),
      hotspot('hs-wp-distillation', 'Distillation Apparatus', poly([198, 132], [264, 132], [264, 252], [198, 252]), { x: 230, y: 338 }, {
        look: [say('narrator', 'A glass coil beads with condensation. A pale green liquid drips into a waiting flask, one slow drop at a time.')],
        interact: [say('narrator', 'The apparatus is working on something that smells like cedar and lightning. Better not to interrupt.')],
      }),
      hotspot('hs-wp-lab-door', 'Library Door', poly([14, 146], [72, 146], [72, 280], [14, 280]), { x: 44, y: 338 }, {
        look: [say('narrator', 'The door back to the library. Candlelight seeps under it.')],
        interact: [...door(ROOM.library, 340, 332)],
      }),
      hotspot('hs-wp-lab-garden-door', 'Garden Door', poly([560, 146], [630, 146], [630, 300], [560, 300]), { x: 594, y: 338 }, {
        look: [say('narrator', 'A service door leads out toward the night garden. The smell of wet moss is stronger here.')],
        interact: [
          ifFlag('library_open', true, [...door(ROOM.garden, 320, 334)], [say('narrator', 'The door is sealed by the same old magic as the rest of the academy.')]),
        ],
      }),
    ],
  };

  const roomClassroom: Room = {
    id: ROOM.classroom,
    name: 'Chapter One — The Spellcraft Classroom',
    description: 'A blue-lit classroom of floating candles, old desks and a chalkboard that is still teaching.',
    background: classroomBg,
    placeholder: '#111a32',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([18, 300], [622, 300], [622, 354], [18, 354])],
    walkBehind: [{ polygon: poly([404, 226], [578, 226], [578, 286], [404, 286]), baseline: 286 }],
    playerStart: { x: 320, y: 334 },
    onEnter: [
      setQuest(QUEST.spellcraft, 'active'),
      ifFlag('wp_classroom_seen', false, [
        say('narrator', 'The classroom is empty, but the candles are still floating. On the chalkboard, three words remain: intention, symbol, energy.'),
        setFlag('wp_classroom_seen'),
      ], []),
    ],
    hotspots: [
      hotspot('hs-wp-chalkboard', 'Chalkboard', poly([170, 36], [468, 36], [468, 190], [170, 190]), { x: 320, y: 338 }, {
        look: [say('narrator', 'The chalkboard is covered in a lesson that has not finished. “A spell is not a wish. It is an agreement between intention, symbol and energy.”')],
        interact: [
          ifFlag('chalkboard_read', true, [say('narrator', 'The lesson is already copied into your journal. The chalk waits for the next hand.')], [
            say('narrator', 'You read the lesson twice. The words settle into something you can use.'),
            setFlag('chalkboard_read'),
            completeObjective(QUEST.spellcraft, OBJ.chalkboard),
            score(10),
          ]),
        ],
      }),
      hotspot('hs-wp-wand', 'Practice Wand', poly([56, 268], [116, 268], [116, 310], [56, 310]), { x: 86, y: 338 }, {
        look: [say('narrator', 'A plain practice wand lies across a desk, tipped with a chip of violet crystal.')],
        interact: [
          ifFlag('wand_taken', true, [say('narrator', 'The wand is in your satchel. It is lighter than it looks.')], [
            say('narrator', 'You pick up the practice wand. The crystal at the tip warms at your touch.'),
            give(ITEM.wand),
            setFlag('wand_taken'),
            completeObjective(QUEST.spellcraft, OBJ.wand),
            score(5),
          ]),
        ],
      }),
      hotspot('hs-wp-rune-table', 'Rune Table', poly([404, 226], [578, 226], [578, 286], [404, 286]), { x: 490, y: 338 }, {
        look: [say('narrator', 'Four stone discs sit in a shallow table. Each bears a mark: earth, water, air, fire. They can be turned but not lifted.')],
        interact: [
          ifFlag('runes_solved', true, [say('narrator', 'The runes are aligned. The table hums a low, satisfied note.')], [
            ifFlag('chalkboard_read', true, [
              ifItem(ITEM.wand, [
                openActivity(ACTIVITY.runes, [
                  setFlag('runes_solved'),
                  completeObjective(QUEST.spellcraft, OBJ.runes),
                  say('narrator', 'The runes turn under your fingers. The chalkboard fills with a new sentence: “Ask the air, and it will answer.”'),
                  give(ITEM.whisperwind),
                  setFlag('whisperwind_learned'),
                  completeObjective(QUEST.spellcraft, OBJ.whisperwind),
                  journal(JOURNAL.spellcraft, 'complete'),
                  score(25),
                ], [say('narrator', 'The runes slide out of alignment. The mural waits, patient as stone.')], [say('narrator', 'The runes wait.')]),
              ], [say('narrator', 'The runes respond to a wand. There is one on the desk.')]),
            ], [say('narrator', 'The runes are arranged according to a lesson you have not read yet. Start with the chalkboard.')]),
          ]),
        ],
      }),
      hotspot('hs-wp-mural', 'Elemental Mural', poly([14, 226], [142, 226], [142, 298], [14, 298]), { x: 78, y: 338 }, {
        look: [say('narrator', 'A faded mural shows a circle of four elements: earth at the root, water in the cup, air above the leaf, fire at the crown.')],
        interact: [say('narrator', 'The order is clear enough: Earth, Water, Air, Fire. Someone has scratched a tiny “root to crown” beneath it.')],
      }),
      hotspot('hs-wp-high-shelf', 'High Shelf', poly([14, 44], [142, 44], [142, 210], [14, 210]), { x: 80, y: 338 }, {
        look: [say('narrator', 'A scroll rests on the high shelf, just out of reach. The air around it is slightly disturbed, as if it has been waiting for a wind.')],
        use: {
          [ITEM.whisperwind]: [
            ifFlag('scroll_taken', true, [say('narrator', 'The shelf is empty except for dust and a few surprised moths.')], [
              say('narrator', 'Whisperwind lifts the scroll from the shelf and drops it neatly into your hand. A fragment of rune-stone falls out of its binding.'),
              give(ITEM.rune),
              setFlag('scroll_taken'),
              score(10),
            ]),
          ],
        },
        interact: [say('narrator', 'The scroll is too high to reach by hand. A little wind would help.')],
      }),
      hotspot('hs-wp-class-cabinet', 'Teaching Cabinet', poly([550, 180], [626, 180], [626, 270], [550, 270]), { x: 590, y: 338 }, {
        look: [say('narrator', 'A locked cabinet full of chalk, spare candle stubs and a jar labeled “Do Not Open Before Third Year.”')],
        interact: [say('narrator', 'The cabinet is locked. Whatever is inside has been waiting longer than you have been alive.')],
      }),
      hotspot('hs-wp-class-door', 'Library Door', poly([572, 126], [630, 126], [630, 232], [572, 232]), { x: 600, y: 338 }, {
        look: [say('narrator', 'The door back to the library. The stair beyond it spirals down into candlelight.')],
        interact: [...door(ROOM.library, 150, 332)],
      }),
    ],
  };

  const roomGarden: Room = {
    id: ROOM.garden,
    name: 'Chapter One — The Familiar’s Garden',
    description: 'A moonlit courtyard of mushrooms, fountain water and a tree hollow that is trying very hard to be empty.',
    background: gardenBg,
    placeholder: '#0c211e',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([18, 300], [622, 300], [622, 354], [18, 354])],
    walkBehind: [
      { polygon: poly([88, 224], [234, 224], [234, 326], [88, 326]), baseline: 326 },
      { polygon: poly([318, 262], [430, 262], [430, 312], [318, 312]), baseline: 312 },
    ],
    playerStart: { x: 320, y: 334 },
    onEnter: [
      setQuest(QUEST.nyx, 'active'),
      ifFlag('wp_garden_seen', false, [
        say('narrator', 'The garden is awake. Fireflies drift between the mushrooms, and the fountain keeps a slow, silver time.'),
        say('narrator', 'Something small moves in the tree hollow. A pair of violet eyes catches the moonlight, then vanishes.'),
        setFlag('wp_garden_seen'),
      ], []),
    ],
    hotspots: [
      hotspot('hs-wp-mushrooms', 'Mushroom Circle', poly([36, 276], [168, 276], [168, 340], [36, 340]), { x: 100, y: 342 }, {
        look: [say('narrator', 'Three kinds of mushroom grow in a careful ring: one blue-spotted, one red-capped, one pale grey. The garden is offering a choice, not a handful.')],
        interact: [say('narrator', 'You should not guess with mushrooms. Identify Ingredient would tell you which one is meant for a familiar.')],
        use: {
          [ITEM.identify]: [
            ifFlag('mushroom_taken', true, [say('narrator', 'The blue-spotted mushroom is already in your satchel. The others are still growing.')], [
              choice('Identify Ingredient reveals the properties of each mushroom. Which one do you take?', [
                ['The blue-spotted mushroom', [
                  say('narrator', 'The blue spots shine. This one is a familiar’s medicine, gentle and strong enough to carry a lost connection home.'),
                  give(ITEM.mushroom),
                  setFlag('mushroom_taken'),
                  completeObjective(QUEST.nyx, OBJ.mushroom),
                  score(10),
                ]],
                ['The red-capped mushroom', [say('narrator', 'The red cap is a fever in mushroom form. Not for a familiar. Not for anyone you like.')]],
                ['The pale grey mushroom', [say('narrator', 'The grey mushroom is ordinary and slightly sad. It would make a fine soup and a poor potion.')]],
              ]),
            ]),
          ],
        },
      }),
      hotspot('hs-wp-bench', 'Stone Bench', poly([318, 262], [430, 262], [430, 312], [318, 312]), { x: 374, y: 342 }, {
        look: [say('narrator', 'A stone bench worn smooth by generations of students. Something glints beneath it.')],
        interact: [
          ifFlag('moonstone_taken', true, [say('narrator', 'The bench is empty now, but the stone still holds a little of the moon’s cool.')], [
            say('narrator', 'You reach beneath the bench and find a moonstone, pale as breath on glass.'),
            give(ITEM.moonstone),
            setFlag('moonstone_taken'),
            completeObjective(QUEST.nyx, OBJ.moonstone),
            score(10),
          ]),
        ],
      }),
      hotspot('hs-wp-fountain', 'Garden Fountain', poly([88, 224], [234, 224], [234, 326], [88, 326]), { x: 162, y: 342 }, {
        look: [say('narrator', 'The fountain runs clear and cold. Its water reflects a moon that is not quite overhead.')],
        interact: [say('narrator', 'The water is clean enough to drink, though the statue in the middle seems to be watching you do it.')],
        use: {
          [ITEM.wateringCan]: [
            ifFlag('can_filled', true, [say('narrator', 'The watering can is already full.')], [
              remove(ITEM.wateringCan),
              give(ITEM.fullCan),
              setFlag('can_filled'),
              completeObjective(QUEST.greenhouse, OBJ.fillCan),
              say('narrator', 'The can fills with fountain water. It is heavier than you expected, and smells faintly of rain.'),
              score(5),
            ]),
          ],
        },
      }),
      hotspot('hs-wp-birdbath', 'Birdbath', poly([262, 240], [330, 240], [330, 314], [262, 314]), { x: 296, y: 342 }, {
        look: [say('narrator', 'A shallow birdbath, empty except for a few bright leaves. A small stone bird watches the tree hollow.')],
        interact: [say('narrator', 'The birdbath is still. The stone bird does not blink, but you have the distinct feeling it is keeping watch.')],
      }),
      hotspot('hs-wp-tree-hollow', 'Tree Hollow', poly([500, 194], [568, 194], [568, 300], [500, 300]), { x: 532, y: 342 }, {
        look: [say('narrator', 'The hollow is just wide enough for a small animal. Two violet eyes watch you from the dark, then narrow.')],
        interact: [say('narrator', 'You crouch beside the hollow. A soft growl answers, followed by a sneeze that sounds almost embarrassed.')],
        talk: [say('narrator', 'You speak softly to the dark. After a moment, a black cat creeps forward, one paw at a time.')],
      }),
      hotspot('hs-wp-cat-statue', 'Cat Statue', poly([574, 238], [622, 238], [622, 314], [574, 314]), { x: 598, y: 342 }, {
        look: [say('narrator', 'A small stone cat sits on the wall, its tail curled around its paws. Someone has tied a faded violet ribbon around its neck.')],
        interact: [say('narrator', 'The statue is worn smooth. It looks like it has been waiting for another cat to come home.')],
      }),
      hotspot('hs-wp-greenhouse-gate', 'Greenhouse Gate', poly([572, 140], [630, 140], [630, 300], [572, 300]), { x: 600, y: 342 }, {
        look: [say('narrator', 'A wrought-iron gate leads into the greenhouse. The glass beyond it is fogged with moisture and green light.')],
        interact: [
          ifFlag('greenhouse_open', true, [...door(ROOM.greenhouse, 320, 334)], [say('narrator', 'The gate is held by a quiet spell. It will open when the garden’s familiar is whole again.')]),
        ],
      }),
      hotspot('hs-wp-garden-door', 'Laboratory Door', poly([8, 138], [66, 138], [66, 300], [8, 300]), { x: 40, y: 342 }, {
        look: [say('narrator', 'The door back to the alchemy laboratory. Green light leaks under it.')],
        interact: [...door(ROOM.lab, 590, 340)],
      }),
      hotspot('hs-wp-garden-path', 'Academy Path', poly([250, 330], [420, 330], [420, 360], [250, 360]), { x: 330, y: 346 }, {
        look: [say('narrator', 'The path curves back toward the entrance. The academy’s towers rise beyond the wall like patient shadows.')],
        interact: [
          ifFlag('courtyard_open', true, [...door(ROOM.courtyard, 320, 342)], [...door(ROOM.entrance, 600, 340)]),
        ],
      }),
    ],
  };

  const roomGreenhouse: Room = {
    id: ROOM.greenhouse,
    name: 'Chapter One — The Greenhouse',
    description: 'A glasshouse of overgrown vines, sleeping flowers and a garden sprite who is trying very hard to be optimistic.',
    background: greenhouseBg,
    placeholder: '#10241c',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([18, 300], [622, 300], [622, 354], [18, 354])],
    walkBehind: [
      { polygon: poly([248, 216], [388, 216], [388, 292], [248, 292]), baseline: 292 },
      { polygon: poly([344, 254], [468, 254], [468, 320], [344, 320]), baseline: 320 },
    ],
    playerStart: { x: 320, y: 334 },
    onEnter: [
      setQuest(QUEST.greenhouse, 'active'),
      ifFlag('wp_greenhouse_seen', false, [
        say('narrator', 'The greenhouse is dying, but politely. Vines have climbed everything, the watering system is silent, and a small green figure is arguing with a sunflower.'),
        say(CHAR.pip, 'You are not sleeping. You are being dramatic. There is a difference, and I am not going to explain it again.'),
        setFlag('wp_greenhouse_seen'),
      ], []),
    ],
    hotspots: [
      hotspot('hs-wp-branches', 'Fallen Branches', poly([344, 254], [468, 254], [468, 320], [344, 320]), { x: 404, y: 342 }, {
        look: [say('narrator', 'A heap of fallen branches blocks the path to the watering can. They are too heavy to move by hand, but not by much.')],
        use: {
          [ITEM.whisperwind]: [
            ifFlag('branches_moved', true, [say('narrator', 'The branches are already piled neatly to one side. The watering can is within reach.')], [
              say('narrator', 'Whisperwind lifts the branches one by one and lays them in a neat pile. A tin watering can is revealed beneath them.'),
              give(ITEM.wateringCan),
              setFlag('branches_moved'),
              completeObjective(QUEST.greenhouse, OBJ.branches),
              score(10),
            ]),
          ],
        },
        interact: [say('narrator', 'The branches are tangled together. A little wind would loosen them.')],
      }),
      hotspot('hs-wp-moonflower', 'Moonflower Plant', poly([248, 216], [388, 216], [388, 292], [248, 292]), { x: 316, y: 342 }, {
        look: [say('narrator', 'A moonflower vine curls around the planter, its buds tightly closed. The soil is dry enough to crack.')],
        use: {
          [ITEM.fullCan]: [
            ifFlag('moonflower_watered', true, [say('narrator', 'The moonflower has already been watered. Its buds are beginning to open.')], [
              remove(ITEM.fullCan),
              say('narrator', 'You water the moonflower slowly. The soil drinks, the leaves lift, and one white bud opens like a small hand.'),
              setFlag('moonflower_watered'),
              completeObjective(QUEST.greenhouse, OBJ.water),
              score(10),
            ]),
          ],
        },
        interact: [say('narrator', 'The moonflower needs water. The watering can is somewhere under the fallen branches.')],
      }),
      hotspot('hs-wp-sunflower', 'Sleeping Sunflower', poly([454, 148], [522, 148], [522, 280], [454, 280]), { x: 488, y: 342 }, {
        look: [say('narrator', 'A tall sunflower bows its head, petals folded shut. It looks less asleep than discouraged.')],
        use: {
          [ITEM.moonstone]: [
            ifFlag('moonstone_focus', true, [say('narrator', 'The moonstone already rests against the sunflower’s stem, gathering light.')], [
              say('narrator', 'You hold the moonstone against the sunflower’s stem. The stone gathers the greenhouse’s dim light and begins to glow.'),
              setFlag('moonstone_focus'),
              score(5),
            ]),
          ],
          [ITEM.spark]: [
            ifFlag('greenhouse_restored', true, [say('narrator', 'The sunflower is awake, turning its face slowly toward you.')], [
              ifFlag('moonflower_watered', true, [
                ifFlag('moonstone_focus', true, [
                  say('narrator', 'Spark of Sight touches the moonstone and flashes through the stem. The sunflower lifts its head, petals opening like a sun rising in a bottle.'),
                  give(ITEM.seed),
                  setFlag('greenhouse_restored'),
                  completeObjective(QUEST.greenhouse, OBJ.sunflower),
                  journal(JOURNAL.greenhouse, 'complete'),
                  score(25),
                ], [say('narrator', 'The sunflower needs a focus for the light. The moonstone from the garden would work.')]),
              ], [say('narrator', 'The sunflower is still thirsty. Water the moonflower first, and let the moisture reach the roots.')]),
            ]),
          ],
        },
        interact: [say('narrator', 'The sunflower does not respond to words. It needs water, light and a reason to try again.')],
      }),
      hotspot('hs-wp-seed-cabinet', 'Seed Cabinet', poly([12, 162], [124, 162], [124, 270], [12, 270]), { x: 66, y: 342 }, {
        look: [say('narrator', 'A cabinet of seed packets, most of them empty. One drawer is labeled “Sunflower — do not lose again.”')],
        interact: [say('narrator', 'The drawer is locked. Pip probably has the key, or has lost it in a plant.')],
      }),
      hotspot('hs-wp-watering-system', 'Broken Watering System', poly([0, 104], [214, 104], [214, 166], [0, 166]), { x: 100, y: 334 }, {
        look: [say('narrator', 'A network of copper pipes runs along the glass roof. One joint has split, and the pressure gauge sits at zero.')],
        interact: [say('narrator', 'The system needs a repair you do not know yet. For now, a watering can will have to do.')],
      }),
      hotspot('hs-wp-glowing-plant', 'Strange Glowing Plant', poly([296, 204], [348, 204], [348, 278], [296, 278]), { x: 320, y: 342 }, {
        look: [say('narrator', 'A small violet plant pulses with light, like a heartbeat with no body around it. It seems to be listening.')],
        interact: [say('narrator', 'The plant leans toward your hand. It is not dangerous, but it is definitely curious.')],
      }),
      hotspot('hs-wp-greenhouse-door', 'Garden Door', poly([556, 134], [630, 134], [630, 300], [556, 300]), { x: 594, y: 342 }, {
        look: [say('narrator', 'The door back to the familiar’s garden. Moonlight and fountain sound drift through it.')],
        interact: [...door(ROOM.garden, 590, 340)],
      }),
    ],
  };

  const roomCourtyard: Room = {
    id: ROOM.courtyard,
    name: 'Chapter Two — The Academy Courtyard',
    description: 'A moonlit courtyard beyond the gate, built around a dry fountain, four empty pedestals and a sundial that has forgotten the sun.',
    background: courtyardBg,
    placeholder: '#101a2c',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([14, 300], [626, 300], [626, 354], [14, 354])],
    walkBehind: [
      { polygon: poly([256, 248], [392, 248], [392, 336], [256, 336]), baseline: 336 },
      { polygon: poly([408, 220], [596, 220], [596, 306], [408, 306]), baseline: 306 },
    ],
    playerStart: { x: 320, y: 342 },
    onEnter: [
      setFlag('courtyard_open'),
      setQuest(QUEST.pedestals, 'active'),
      ifFlag('wp_courtyard_seen', false, [
        say('narrator', 'Beyond the gate, the academy opens into a courtyard that has been waiting under the moon. A dry fountain stands at its center, ringed by four empty pedestals.'),
        say('narrator', 'A sundial leans beside the wall, its shadow fixed on a direction that no longer makes sense. An old map is sealed beneath glass nearby.'),
        setFlag('wp_courtyard_seen'),
      ], []),
    ],
    hotspots: [
      hotspot('hs-wp-courtyard-map', 'Ancient Academy Map', poly([20, 214], [122, 214], [122, 286], [20, 286]), { x: 76, y: 342 }, {
        look: [say('narrator', 'A brittle map is sealed beneath a sheet of clouded glass. Four empty sockets are drawn around the courtyard fountain.')],
        interact: [
          ifFlag('academy_map_found', true, [say('narrator', 'The map is already in your satchel. The four sockets are still waiting.')], [
            say('narrator', 'You lift the glass and take the map. In the margin, in a hand that presses too hard: “The stones remember the corners of the world.”'),
            give(ITEM.map),
            setFlag('academy_map_found'),
            completeObjective(QUEST.pedestals, OBJ.courtyardMap),
            journal(JOURNAL.courtyard),
            score(10),
          ]),
        ],
      }),
      hotspot('hs-wp-courtyard-sundial', 'Broken Sundial', poly([132, 252], [216, 252], [216, 322], [132, 322]), { x: 174, y: 342 }, {
        look: [say('narrator', 'The sundial’s gnomon is bent. Four directions are cut into its rim: east, south, west and north. The shadow has not moved in a very long time.')],
        interact: [
          ifFlag('sundial_aligned', true, [say('narrator', 'The sundial is aligned. Its shadow points to the fountain, where the hidden stair waits.')], [
            ifFlag('academy_map_found', true, [
              openActivity(ACTIVITY.sundial, [
                setFlag('sundial_aligned'),
                completeObjective(QUEST.pedestals, OBJ.courtyardMessage),
                say('narrator', 'The fountain’s water draws back from a seam in the stone. Beneath it, a narrow stair descends toward a door of stars.'),
                say('narrator', 'On the rim of the dial, new letters appear: “The Observatory keeps what the sky forgets. Climb when the three winter stars are named.”'),
                score(25),
              ], [say('narrator', 'The dial shivers and returns to its old position. The map’s rhyme begins with the place where the sun is born.')], [say('narrator', 'The dial waits.')]),
            ], [say('narrator', 'The dial’s markings are worn past reading. The ancient map might remember the order.')]),
          ]),
        ],
      }),
      hotspot('hs-wp-courtyard-pedestals', 'Four Empty Pedestals', poly([410, 220], [596, 220], [596, 306], [410, 306]), { x: 500, y: 342 }, {
        look: [say('narrator', 'Four stone pedestals stand around the fountain. Each has a socket shaped like a different element: earth, fire, water, air. All four are empty.')],
        interact: [
          ifFlag('pedestals_seen', true, [say('narrator', 'The four sockets are still empty. The map says the stones sleep beyond the academy grounds.')], [
            say('narrator', 'You brush the dust from the sockets. Earth, fire, water, air. The pedestals are not broken; they are waiting for something that was taken away.'),
            setFlag('pedestals_seen'),
            completeObjective(QUEST.pedestals, OBJ.courtyardPedestals),
            score(5),
          ]),
        ],
      }),
      hotspot('hs-wp-courtyard-fountain', 'Dry Fountain', poly([256, 248], [392, 248], [392, 336], [256, 336]), { x: 324, y: 342 }, {
        look: [say('narrator', 'The fountain is dry, but the stone basin is clean. Four channels run outward from its center toward the pedestals.')],
        use: {
          [ITEM.spark]: [
            ifFlag('fountain_inscription', true, [say('narrator', 'The inscription still glows faintly: “When the four are home, the water will remember the sky.”')], [
              say('narrator', 'Spark of Sight runs along the basin. Hidden letters surface beneath the rim: “When the four are home, the water will remember the sky.”'),
              setFlag('fountain_inscription'),
              score(10),
            ]),
          ],
        },
      }),
      hotspot('hs-wp-courtyard-stair', 'Sunken Stair', poly([286, 320], [354, 320], [354, 356], [286, 356]), { x: 320, y: 346 }, {
        look: [say('narrator', 'A seam in the fountain’s stone is just wide enough for a person. Cold air rises from below, carrying the smell of old paper and starlight.')],
        interact: [
          ifFlag('sundial_aligned', true, [
            say('narrator', 'You step down into the fountain’s hidden stair. The academy’s oldest door waits below, marked with three winter stars.'),
            ...door(ROOM.observatory, 320, 334),
          ], [say('narrator', 'The seam is sealed. The sundial is the key; its shadow must point the way.')]),
        ],
      }),
      hotspot('hs-wp-courtyard-statue', 'Weathered Statue', poly([206, 204], [260, 204], [260, 292], [206, 292]), { x: 234, y: 342 }, {
        look: [say('narrator', 'A statue of a woman with a staff and a closed book. Her face is worn away, but her posture is unmistakably stubborn.')],
        use: {
          [ITEM.spark]: [
            ifFlag('elowen_statue_seen', true, [say('narrator', 'The hidden name still reads ELOWEN. The stone is warm under your hand.')], [
              say('narrator', 'Spark of Sight reveals a name cut into the base: ELOWEN. Beneath it: “The sky is not a ceiling.”'),
              setFlag('elowen_statue_seen'),
              score(10),
            ]),
          ],
        },
      }),
      hotspot('hs-wp-courtyard-garden', 'Garden Arch', poly([578, 184], [640, 184], [640, 308], [578, 308]), { x: 610, y: 342 }, {
        look: [say('narrator', 'An arch of twisted iron leads toward the familiar’s garden. Fountain sound and the smell of moss drift through it.')],
        interact: [...door(ROOM.garden, 320, 334)],
      }),
      hotspot('hs-wp-courtyard-entrance', 'Academy Entrance', poly([0, 304], [92, 304], [92, 360], [0, 360]), { x: 46, y: 344 }, {
        look: [say('narrator', 'The path back to the entrance hall. The gate’s lanterns burn somewhere beyond the wall.')],
        interact: [...door(ROOM.entrance, 320, 334)],
      }),
    ],
  };

  const roomObservatory: Room = {
    id: ROOM.observatory,
    name: 'Chapter Two — The Observatory',
    description: 'A circular observatory under a cracked dome, where a great telescope, a celestial clock and a wall of winter stars wait for someone to put them in order.',
    background: observatoryBg,
    placeholder: '#0c1530',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([14, 300], [626, 300], [626, 354], [14, 354])],
    walkBehind: [
      { polygon: poly([392, 150], [512, 150], [512, 306], [392, 306]), baseline: 306 },
      { polygon: poly([226, 214], [352, 214], [352, 300], [226, 300]), baseline: 300 },
    ],
    playerStart: { x: 320, y: 334 },
    onEnter: [
      setQuest(QUEST.observatory, 'active'),
      ifFlag('wp_observatory_seen', false, [
        say('narrator', 'The stair ends in a round room under a cracked dome. A great telescope points at a window of stars, and a clock with three rings waits beneath it.'),
        say('narrator', 'From somewhere in the rafters, a rough voice mutters: “Late. Late. The sky does not wait for late.” Then nothing.'),
        setFlag('wp_observatory_seen'),
      ], []),
    ],
    hotspots: [
      hotspot('hs-wp-observatory-chart', 'Broken Star Chart', poly([48, 230], [194, 230], [194, 314], [48, 314]), { x: 120, y: 342 }, {
        look: [say('narrator', 'A star chart lies open on a low table. Most of its ink has faded to silver dust, but three points still catch the candlelight.')],
        use: {
          [ITEM.elixir]: [
            ifFlag('chart_revealed', true, [say('narrator', 'The chart is already clear. Crown, Cup, Key. The winter path is written in violet light.')], [
              say('narrator', 'You let a single drop of Elixir of Clarity fall onto the chart. The faded ink returns all at once: a crown, a cup, and a key, joined by a thin line.'),
              say('narrator', 'In the margin, in Elowen’s hand: “The crown guides. The cup holds. The key opens. Set the clock before you look.”'),
              setFlag('chart_revealed'),
              completeObjective(QUEST.observatory, OBJ.chart),
              score(15),
            ]),
          ],
        },
      }),
      hotspot('hs-wp-observatory-clock', 'Celestial Clock', poly([226, 214], [352, 214], [352, 300], [226, 300]), { x: 290, y: 342 }, {
        look: [say('narrator', 'Three brass rings turn around a dark center. Each ring bears a constellation: a crown, a cup, a key, and a fourth shape worn almost smooth.')],
        interact: [
          ifFlag('clock_aligned', true, [say('narrator', 'The clock is aligned. Its rings hold the winter path: Crown, Cup, Key.')], [
            ifFlag('chart_revealed', true, [
              openActivity(ACTIVITY.clock, [
                setFlag('clock_aligned'),
                completeObjective(QUEST.observatory, OBJ.clock),
                say('narrator', 'The rings settle. The telescope turns toward the east window with a soft, expensive click.'),
                score(25),
              ], [say('narrator', 'The rings drift apart. The mural still shows the order: Crown, Cup, Key.')], [say('narrator', 'The clock waits.')]),
            ], [say('narrator', 'The rings have no labels left. The star chart might remember the order.')]),
          ]),
        ],
      }),
      hotspot('hs-wp-observatory-telescope', 'Great Telescope', poly([394, 150], [512, 150], [512, 306], [394, 306]), { x: 450, y: 342 }, {
        look: [say('narrator', 'A telescope of black iron and silver, taller than you and pointed at a shuttered window. Three small stars are etched into its barrel.')],
        interact: [
          ifFlag('observatory_solved', true, [say('narrator', 'The telescope is still aimed at the three winter stars. The lens in your satchel hums in answer.')], [
            ifFlag('clock_aligned', true, [
              say('narrator', 'You look through the telescope. The three winter stars slide into a perfect line, and the window opens onto a sky that is not the sky outside.'),
              say('narrator', 'For a moment you see a silver well under a black moon. A voice, old and tired and kind, says: “Moonwell. Bring the lilies when the water remembers.”'),
              completeObjective(QUEST.observatory, OBJ.telescope),
            ], [say('narrator', 'The telescope is aimed at a shuttered window. The celestial clock must be aligned before the shutter will open.')]),
          ]),
        ],
      }),
      hotspot('hs-wp-observatory-mural', 'Constellation Mural', poly([166, 36], [318, 36], [318, 178], [166, 178]), { x: 242, y: 342 }, {
        look: [say('narrator', 'A mural of the winter sky curves across the wall. A crown, a cup and a key are painted in gold, one after another. A fourth constellation has been scratched away.')],
        interact: [say('narrator', 'The order is plain: Crown, Cup, Key. Beneath it, a smaller line reads: “What was erased is not gone.”')],
      }),
      hotspot('hs-wp-observatory-cabinet', 'Chart Cabinet', poly([548, 188], [632, 188], [632, 300], [548, 300]), { x: 590, y: 342 }, {
        look: [say('narrator', 'A narrow cabinet of rolled charts. Its lock is green with age, and the drawers are labeled with years that predate the academy’s fall.')],
        interact: [
          ifFlag('observatory_solved', true, [say('narrator', 'The cabinet opens now. Inside are charts of a silver well, a frozen lake and a tower that is not on any map. The next chapters are already drawn.')], [say('narrator', 'The cabinet is locked. The lock has no keyhole, only a small star-shaped depression.')]),
        ],
      }),
      hotspot('hs-wp-observatory-crystal', 'Moon Crystal', poly([506, 230], [542, 230], [542, 300], [506, 300]), { x: 522, y: 342 }, {
        look: [say('narrator', 'A shard of moon crystal rests on a iron stand. It is cloudy until you look directly at it, then clear enough to show a tiny reflected sky.')],
        use: {
          [ITEM.spark]: [
            say('narrator', 'Spark of Sight wakes the crystal. A thin beam of moonlight crosses the room and touches the telescope’s barrel.'),
            setFlag('observatory_crystal_lit'),
            score(5),
          ],
        },
      }),
      hotspot('hs-wp-observatory-door', 'Courtyard Stair', poly([0, 174], [72, 174], [72, 320], [0, 320]), { x: 34, y: 342 }, {
        look: [say('narrator', 'The stair back to the courtyard. Fountain light flickers at the top of the steps.')],
        interact: [...door(ROOM.courtyard, 320, 342)],
      }),
      hotspot('hs-wp-observatory-moonwell', 'Moonwell Stair', poly([574, 306], [640, 306], [640, 360], [574, 360]), { x: 606, y: 344 }, {
        look: [say('narrator', 'A second stair descends behind the telescope, toward the sound of water. The air at its mouth is cold and bright.')],
        interact: [
          ifFlag('observatory_solved', true, [
            say('narrator', 'The silver ward parts as you approach. The stair descends into the sound of water and a faint, waiting light.'),
            ...door(ROOM.moonwell, 320, 342),
          ], [say('narrator', 'The Moonwell stair is sealed by a ward of silver light. The voice in the telescope said to bring lilies.')]),
        ],
      }),
    ],
  };

  const roomMoonwell: Room = {
    id: ROOM.moonwell,
    name: 'Chapter Three — The Moonwell',
    description: 'A drowned chapel beneath the Observatory, where a black well waits under a shaft of moonlight and four stone lilies hold the phases of the moon.',
    background: moonwellBg,
    placeholder: '#071420',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([14, 300], [626, 300], [626, 354], [14, 354])],
    walkBehind: [{ polygon: poly([236, 260], [404, 260], [404, 332], [236, 332]), baseline: 332 }],
    playerStart: { x: 320, y: 342 },
    onEnter: [
      setQuest(QUEST.moonwell, 'active'),
      ifFlag('wp_moonwell_seen', false, [
        say('narrator', 'The stair ends in a drowned chapel. A black well fills the center of the floor, ringed by four stone lily cups and open to a shaft of moonlight.'),
        say('narrator', 'The raven from the Observatory lands on a root above the water. “Lilies first,” it says. “Water after. Then the stones.”'),
        setFlag('wp_moonwell_seen'),
      ], []),
    ],
    hotspots: [
      hotspot('hs-wp-moonwell-stair', 'Observatory Stair', poly([0, 168], [92, 168], [92, 312], [0, 312]), { x: 46, y: 342 }, {
        look: [say('narrator', 'The stair climbs back toward the Observatory. Silver light spills down the worn steps.')],
        interact: [...door(ROOM.observatory, 606, 344)],
      }),
      hotspot('hs-wp-moonwell-inscription', 'Silver Inscription', poly([84, 208], [150, 208], [150, 292], [84, 292]), { x: 118, y: 342 }, {
        look: [say('narrator', 'A slab of pale stone is set into the wall. Most of the letters have worn away, leaving only four shallow circles and a line of silver dust.')],
        use: {
          [ITEM.starSight]: [
            ifFlag('moonwell_rhyme_read', true, [say('narrator', 'The rhyme is already bright in your memory: dark, sliver, whole, silver.')], [
              say('narrator', 'Star Sight finds the words beneath the worn stone. They burn silver for a moment, then settle into the slab.'),
              say('narrator', '“Dark seeds sleep. A silver sliver wakes them. The whole face opens them. The last silver closes the circle.”'),
              setFlag('moonwell_rhyme_read'),
              completeObjective(QUEST.moonwell, OBJ.moonwellRhyme),
              score(15),
            ]),
          ],
        },
        interact: [
          ifFlag('moonwell_rhyme_read', true, [say('narrator', 'Dark, sliver, whole, silver. The four lily cups are waiting.')], [
            say('narrator', 'The inscription is too worn to read. Star Sight might find what the stone remembers.'),
          ]),
        ],
      }),
      hotspot('hs-wp-moonwell-dial', 'Lunar Lily Dial', poly([160, 246], [236, 246], [236, 308], [160, 308]), { x: 198, y: 342 }, {
        look: [say('narrator', 'Four stone lily cups turn on a circular dial. Each cup is marked with a different moon phase, and each is empty.')],
        use: {
          [ITEM.lens]: [
            ifFlag('lilies_aligned', true, [say('narrator', 'The lilies are open. Moonlight pools in their silver hearts.')], [
              ifFlag('moonwell_rhyme_read', true, [
                openActivity(ACTIVITY.lunarLilies, [
                  setFlag('lilies_aligned'),
                  completeObjective(QUEST.moonwell, OBJ.moonwellLilies),
                  say('narrator', 'The four lilies open in a ring. Their roots drink the moonlight, and the well begins to fill from below.'),
                  score(50),
                ], [say('narrator', 'The lily cups turn back to darkness. The inscription still remembers the order.')], [say('narrator', 'The dial waits.')]),
              ], [say('narrator', 'The lily cups are dark. You need the phase rhyme before the lens can focus the light.')]),
            ]),
          ],
        },
        interact: [
          ifFlag('lilies_aligned', true, [say('narrator', 'The lilies are open. The well is full and bright.')], [
            ifFlag('moonwell_rhyme_read', true, [say('narrator', 'The dial has four cups and no handle. Select the Celestial Lens and use it here to focus the moonlight.')], [say('narrator', 'The cups are marked with phases, but the order is not carved into the dial. The inscription may remember it.')]),
          ]),
        ],
      }),
      hotspot('hs-wp-moonwell-water', 'Moonwell Water', poly([256, 278], [384, 278], [384, 334], [256, 334]), { x: 320, y: 342 }, {
        look: [say('narrator', 'The well is a perfect circle of black water. When you lean close, the reflection shows a sky with too many stars.')],
        interact: [
          ifFlag('moonwell_solved', true, [say('narrator', 'The water is still silver. Somewhere below, a current is turning toward the four corners of the world.')], [
            ifFlag('lilies_aligned', true, [
              say('narrator', 'You touch the surface. The water accepts your hand without a ripple.'),
              say('narrator', 'Elowen’s voice rises from the well: “The lilies remember. The water remembers. Now the stones must come home.”'),
              completeObjective(QUEST.moonwell, OBJ.moonwellWater),
            ], [say('narrator', 'The well is dry and closed. The four lily cups have not yet opened.')]),
          ]),
        ],
      }),
      hotspot('hs-wp-moonwell-door', 'Sealed Stone Door', poly([548, 178], [632, 178], [632, 306], [548, 306]), { x: 590, y: 342 }, {
        look: [say('narrator', 'A low stone door waits behind the well. Four sockets are cut into its frame: a leaf, a flame, a wave and a feather.')],
        interact: [
          ifFlag('moonwell_solved', true, [say('narrator', 'The Moonwell has opened the way, but the door still wants the four elemental stones. The Crystal Cavern lies beyond the academy wall.')], [say('narrator', 'The door is sealed by the four elemental sockets. The Moonwell must be woken before it will show you the way.')]),
        ],
      }),
      hotspot('hs-wp-moonwell-raven', 'Raven’s Perch', poly([492, 42], [570, 42], [570, 116], [492, 116]), { x: 530, y: 342 }, {
        look: [say('narrator', 'The raven sits on a black root above the water, one eye like a drop of ink. It is trying very hard to look unimpressed.')],
        interact: [
          ifFlag('moonwell_solved', true, [say('narrator', '“Good,” says the raven. “The stones are next. Try not to drown before the first one.”')], [say('narrator', '“Lilies first,” the raven repeats. “Then water. Then stones. I will not say it a third time. Probably.”')]),
        ],
      }),
    ],
  };

  const restoreNyxActions: Action[] = [
    completeObjective(QUEST.nyx, OBJ.potion),
    completeObjective(QUEST.nyx, OBJ.findNyx),
    remove(ITEM.restoration),
    say('narrator', 'Nyx laps at the potion. Her ears lift, then her tail, then the violet light in her eyes.'),
    say(CHAR.nyx, 'Oh. Oh, there it is. The world has a floor again. I had forgotten how loud the stars are.'),
    setFlag('nyx_restored'),
    completeObjective(QUEST.nyx, OBJ.restoreNyx),
    journal(JOURNAL.nyx, 'complete'),
    say(CHAR.nyx, 'You are the one who found me. I suppose that makes us a pair. Try not to be boring.'),
    score(25),
  ];

  const player: Character = {
    ...newCharacter('The Young Witch', true),
    ...playerArt,
    id: CHAR.player,
    shirtColor: '#6b4a8f',
    skinColor: '#d9a37e',
    hairColor: '#5a2f2a',
    height: 74,
    speechColor: '#f0c46a',
    startRoomId: ROOM.library,
    startPos: { x: 320, y: 332 },
    interactions: interactions({
      look: [say('narrator', 'A young woman with a satchel full of blank pages and a coat that has already seen one impossible forest. She is beginning to suspect she is a witch.')],
    }),
  };

  const learnSparkActions = sparkLessonActions();

  const thistleDialog: DialogTopic[] = [
    {
      id: 'topic-wp-thistle-begin',
      option: 'Where do I begin?',
      condition: { type: 'none', key: '' },
      once: true,
      actions: [
        completeObjective(QUEST.library, OBJ.talkThistle),
        say(CHAR.thistle, 'At the beginning, preferably. Since we do not have one of those, start with the floating book. It has been dropping pages again.'),
        say(CHAR.thistle, 'Find the torn translation page. Then bring it to me. We will see whether the academy remembers you.'),
      ],
    },
    {
      id: 'topic-wp-thistle-academy',
      option: 'What happened to the academy?',
      condition: { type: 'none', key: '' },
      once: true,
      actions: [
        say(CHAR.thistle, 'The wards failed. The index went dark. The library forgot its own order, which is a dangerous thing for a library.'),
        say(CHAR.thistle, 'The academy is not dead. It is waiting. There is a difference, and it is mostly made of stubbornness.'),
      ],
    },
    {
      id: 'topic-wp-thistle-page',
      option: 'I found a torn translation page.',
      condition: { type: 'hasItem', key: ITEM.translation },
      once: true,
      actions: [
        ifFlag(
          'spark_learned',
          true,
          [say(CHAR.thistle, 'You already carry Spark of Sight. Keep the page; it may still be useful.')],
          learnSparkActions,
        ),
      ],
    },
    {
      id: 'topic-wp-thistle-index',
      option: 'How does the library index work?',
      condition: { type: 'flag', key: 'spark_learned' },
      once: true,
      actions: [
        say(CHAR.thistle, 'The index wants five symbols in the order the translation gives. Moon above, Eye within, Flame between, Leaf below, Key at the door.'),
        say(CHAR.thistle, 'Cast Spark of Sight on the index, then set the symbols. The library will do the rest.'),
      ],
    },
    {
      id: 'topic-wp-thistle-index-done',
      option: 'The index is awake.',
      condition: { type: 'flag', key: 'index_restored' },
      once: true,
      actions: [
        say(CHAR.thistle, 'Then the academy has decided you are not a nuisance. Yet.'),
        say(CHAR.thistle, 'The inner doors will open for you now. Professor Rowan is in the alchemy laboratory. The spellcraft classroom is up the spiral stair.'),
      ],
    },
    {
      id: 'topic-wp-thistle-gate',
      option: 'The gate is still closed.',
      condition: { type: 'flag', key: 'library_open' },
      once: false,
      actions: [
        ifFlag('academy_gate_opened', true, [
          say(CHAR.thistle, 'I know. I heard it. The statues have been insufferably pleased with themselves all morning.'),
        ], [
          say(CHAR.thistle, 'Read the plaque. Cast Spark of Sight on the statues. Give the gate a lantern and the order it expects.'),
          say(CHAR.thistle, 'Knowledge opens. Wisdom lights. In that order, child. The gate is old and has no sense of irony.'),
        ]),
      ],
    },
    {
      id: 'topic-wp-thistle-final',
      option: 'What comes next?',
      condition: { type: 'flag', key: 'greenhouse_restored' },
      once: false,
      actions: [
        ifFlag('gate_complete', true, [
          ifFlag('observatory_solved', true, [
            ifFlag('pedestal_stage_ready', true, [
              ifFlag('moonwell_solved', true, [
                say(CHAR.thistle, 'You have read the heavens, woken the four sockets and brought the Moonwell back to the sky.'),
                say(CHAR.thistle, 'The stones are still beyond these walls, but the path is open. Chapters One through Three are only the first turning.'),
                win(
                  'The Witch’s Path',
                  'Chapters One through Three — The Academy Grounds and the Moonwell — are complete.\n\nThe library is awake, the gate is open, the greenhouse is alive, the Observatory has named the winter path, and the Moonwell has remembered the sky. Four empty pedestals wait for the elemental stones, and the sealed door below the well has begun to listen.\n\nThe witch’s path continues.',
                ),
              ], [
                say(CHAR.thistle, 'You have read the heavens and woken the four sockets. The academy is listening again.'),
                say(CHAR.thistle, 'But the Moonwell is still dreaming beneath the Observatory. Its stair is open now. Take the lilies and let the water remember the sky.'),
                journal(JOURNAL.moonwell),
                setFlag('chapter_three_started'),
              ]),
            ], [
              say(CHAR.thistle, 'The stars are not enough on their own. The courtyard’s four pedestals are still waiting for your attention.'),
              say(CHAR.thistle, 'Read the ancient map and set the sundial. The Observatory can wait while you remember the ground beneath your feet.'),
            ]),
          ], [
            say(CHAR.thistle, 'Then stand where the light can see you. The academy has been waiting for someone who asks better questions than she answers.'),
            say(CHAR.thistle, 'You restored the index, opened the gate, learned two disciplines, found a familiar and woke a garden. That is not a small thing.'),
            say(CHAR.thistle, 'But the First Trial was only the gate. The courtyard beyond it is waking, and the Observatory has been waiting for a reader. Go through the gate. Find the map. Set the sundial.'),
            journal(JOURNAL.courtyard),
            setFlag('chapter_two_started'),
          ]),
        ], [
          say(CHAR.thistle, 'Almost. The entrance trial is not finished. The gate may be open, but its lesson is not.'),
          say(CHAR.thistle, 'Return to the plaque and the statues. Knowledge opens. Wisdom lights. Do not make me write it on your hand.'),
        ]),
      ],
    },
  ];

  const thistle: Character = {
    ...newCharacter('Thistle', false),
    ...thistleArt,
    id: CHAR.thistle,
    shirtColor: '#5a4a7a',
    skinColor: '#c98f70',
    hairColor: '#d7d2c8',
    height: 68,
    speechColor: '#e3c47a',
    startRoomId: ROOM.library,
    startPos: { x: 470, y: 318 },
    facing: 'left',
    interactions: interactions({
      look: [say('narrator', 'Thistle, keeper of the Grand Library. Silver hair, round spectacles, a violet robe, and a staff of twisted branches that seems to be leaning toward you.')],
      use: {
        [ITEM.translation]: [
          ifFlag(
            'spark_learned',
            true,
            [say(CHAR.thistle, 'You already carry Spark of Sight. Keep the page; it may still be useful.')],
            [
              say('narrator', 'You hold out the torn translation page. Thistle takes it, turns it toward the candlelight, and nods once.'),
              ...learnSparkActions,
            ],
          ),
        ],
      },
      interact: [
        ifFlag('spark_learned', true, [
          say(CHAR.thistle, 'The index is that way. The gate is that way. The tea is cold. Choose wisely.'),
        ], [
          say(CHAR.thistle, 'Do not hover, child. Floating books are easier to catch than good questions.'),
        ]),
      ],
    }),
    dialog: thistleDialog,
  };

  const rowanDialog: DialogTopic[] = [
    {
      id: 'topic-wp-rowan-teach',
      option: 'Teach me alchemy.',
      condition: { type: 'none', key: '' },
      once: true,
      actions: [
        completeObjective(QUEST.alchemy, OBJ.talkRowan),
        setFlag('alchemy_started'),
        say(CHAR.rowan, 'Finally. Someone who asks before touching the bottles.'),
        say(CHAR.rowan, 'Alchemy is not recipes. It is listening to what a thing wants to become, then giving it a clean vessel and a fair chance.'),
        say(CHAR.rowan, 'My recipe book is missing half its pages. Find the loose page under the mortar. Then bring me lavender, moonflower petals and a vial. We will make clarity.'),
      ],
    },
    {
      id: 'topic-wp-rowan-recipe',
      option: 'Where is the missing page?',
      condition: { type: 'flag', key: 'alchemy_started' },
      once: true,
      actions: [
        say(CHAR.rowan, 'Under the mortar, last I saw. It has been hiding there since the cauldron told it a joke.'),
        say(CHAR.rowan, 'The page says: lavender first, then moonflower. Crush. Steep. Stir three times. Do not stir four times. Four is how you get opinions.'),
      ],
    },
    {
      id: 'topic-wp-rowan-elixir',
      option: 'I brewed the Elixir of Clarity.',
      condition: { type: 'flag', key: 'elixir_brewed' },
      once: true,
      actions: [
        say(CHAR.rowan, 'You did? Without setting anything on fire? I am almost disappointed.'),
        say(CHAR.rowan, 'Keep it. Clarity is wasted on people who never doubt themselves. You will know when to drink it.'),
        say(CHAR.rowan, 'And take this spare vial. The garden has a cat who needs a different kind of medicine.'),
        give(ITEM.vial),
      ],
    },
    {
      id: 'topic-wp-rowan-clarity',
      option: 'What is the elixir for?',
      condition: { type: 'flag', key: 'alchemy_started' },
      once: true,
      actions: [
        say(CHAR.rowan, 'For seeing what is actually there instead of what you are afraid is there. Use it sparingly. Truth is a strong solvent.'),
      ],
    },
  ];

  const rowan: Character = {
    ...newCharacter('Professor Rowan', false),
    ...rowanArt,
    id: CHAR.rowan,
    shirtColor: '#3f6b5a',
    skinColor: '#b97d5a',
    hairColor: '#3a2a20',
    height: 70,
    speechColor: '#7fe3d4',
    startRoomId: ROOM.lab,
    startPos: { x: 470, y: 318 },
    facing: 'left',
    interactions: interactions({
      look: [say('narrator', 'Professor Rowan, master of alchemy. Her coat has more stains than a map, and her hands are steadier than her conversation.')],
      interact: [
        ifFlag('elixir_brewed', true, [
          say(CHAR.rowan, 'The cauldron is resting. Do not wake it. It has been through a lot.'),
        ], [
          say(CHAR.rowan, 'Mind the bottles. Some of them are older than the academy and considerably more temperamental.'),
        ]),
      ],
      use: {
        [ITEM.moonflower]: [say('narrator', 'Rowan takes the petals, sniffs them, and hands them back. “Those are for the elixir, not for me. I am already clear enough to be dangerous.”')],
      },
    }),
    dialog: rowanDialog,
  };

  const nyxDialog: DialogTopic[] = [
    {
      id: 'topic-wp-nyx-hurt',
      option: 'What happened to you?',
      condition: { type: 'none', key: '' },
      once: true,
      actions: [
        setFlag('nyx_found'),
        completeObjective(QUEST.nyx, OBJ.findNyx),
        say(CHAR.nyx, 'I was the academy’s familiar. Then the wards broke, and the thread between me and the magic went… quiet.'),
        say(CHAR.nyx, 'I can still taste the world. I just cannot reach it. Like a song played on the other side of a wall.'),
        say(CHAR.nyx, 'A blue-spotted mushroom and a moonstone, brewed at Rowan’s cauldron. That would give me a thread to hold.'),
      ],
    },
    {
      id: 'topic-wp-nyx-mushroom',
      option: 'I found the blue-spotted mushroom.',
      condition: { type: 'hasItem', key: ITEM.mushroom },
      once: true,
      actions: [
        say(CHAR.nyx, 'Good. Crush it into a tincture with a glass vial. Then finish it at the cauldron with the moonstone. Do not skip the moonstone. I am not drinking mushroom water.'),
      ],
    },
    {
      id: 'topic-wp-nyx-potion',
      option: 'I brought the restoration potion.',
      condition: { type: 'hasItem', key: ITEM.restoration },
      once: false,
      actions: [
        ifFlag('nyx_restored', true, [say(CHAR.nyx, 'I am already here. All of me. It is going to take some getting used to.')], restoreNyxActions),
      ],
    },
    {
      id: 'topic-wp-nyx-after',
      option: 'You are back.',
      condition: { type: 'flag', key: 'nyx_restored' },
      once: true,
      actions: [
        say(CHAR.nyx, 'I am. The greenhouse is open to us now. Pip has been trying to wake that sunflower for weeks.'),
        say(CHAR.nyx, 'I can smell the trouble from here. It smells like a very stubborn plant.'),
      ],
    },
  ];

  const nyx: Character = {
    ...newCharacter('Nyx', false),
    ...nyxArt,
    id: CHAR.nyx,
    shirtColor: '#2a2330',
    skinColor: '#2a2330',
    hairColor: '#191620',
    height: 54,
    speechColor: '#c4a7ff',
    startRoomId: ROOM.garden,
    startPos: { x: 526, y: 318 },
    facing: 'left',
    interactions: interactions({
      look: [say('narrator', 'A black cat with violet eyes and a torn ear. She sits very still, as if she is listening for something just out of reach.')],
      interact: [
        ifFlag('nyx_restored', true, [
          say(CHAR.nyx, 'You are blocking the moonlight. I am not moving. We can negotiate.'),
        ], [
          say('narrator', 'The cat watches you from the hollow. Her tail flicks once, then goes still.'),
        ]),
      ],
      use: {
        [ITEM.restoration]: [
          ifFlag('nyx_restored', true, [say(CHAR.nyx, 'I have already had my medicine. Save the rest for a rainy day.')], restoreNyxActions),
        ],
      },
    }),
    dialog: nyxDialog,
  };

  const pipDialog: DialogTopic[] = [
    {
      id: 'topic-wp-pip-trouble',
      option: 'What happened here?',
      condition: { type: 'none', key: '' },
      once: true,
      actions: [
        setFlag('pip_met'),
        completeObjective(QUEST.greenhouse, OBJ.talkPip),
        say(CHAR.pip, 'The watering system broke, the moonflower went thirsty, and the sunflower decided to become a philosopher about it.'),
        say(CHAR.pip, 'Also the branches fell. I am not saying I knocked them over. I am saying the wind has a lot to answer for.'),
        say(CHAR.pip, 'If you can clear the branches, water the moonflower and wake the sunflower, the greenhouse will remember how to be alive.'),
      ],
    },
    {
      id: 'topic-wp-pip-wind',
      option: 'How do I move the branches?',
      condition: { type: 'flag', key: 'pip_met' },
      once: true,
      actions: [
        say(CHAR.pip, 'Whisperwind. The classroom has a practice wand, and the rune table is very persuasive.'),
        say(CHAR.pip, 'Once the branches are clear, take the watering can to the fountain in the garden. Then water the moonflower.'),
        say(CHAR.pip, 'The sunflower needs moonlight and a reason to wake. A moonstone and Spark of Sight should do it. The moonstone is under the garden bench.'),
      ],
    },
    {
      id: 'topic-wp-pip-alive',
      option: 'The greenhouse is awake.',
      condition: { type: 'flag', key: 'greenhouse_restored' },
      once: true,
      actions: [
        say(CHAR.pip, 'You did it. The sunflower is looking at me again. I think it is judging my hat.'),
        say(CHAR.pip, 'Take this seed. It is from the first sunflower the academy ever grew. It will know what to do in your hands.'),
        say('narrator', 'Pip presses a warm golden seed into your palm. Somewhere in the glass roof, a bird begins to sing.'),
      ],
    },
  ];

  const pip: Character = {
    ...newCharacter('Pip', false),
    ...pipArt,
    id: CHAR.pip,
    shirtColor: '#5d8a58',
    skinColor: '#b6d6a2',
    hairColor: '#7aa85e',
    height: 56,
    speechColor: '#f0d27d',
    startRoomId: ROOM.greenhouse,
    startPos: { x: 458, y: 320 },
    facing: 'left',
    interactions: interactions({
      look: [say('narrator', 'Pip, a garden sprite with leaf-shaped ears and a hat that appears to be mostly moss. He is very small and very serious about plants.')],
      interact: [
        ifFlag('greenhouse_restored', true, [
          say(CHAR.pip, 'The sunflower is awake. The moonflower is open. The watering system is still broken, but I am choosing to focus on the positives.'),
        ], [
          say(CHAR.pip, 'Mind the roots. They are sensitive, and they gossip.'),
        ]),
      ],
    }),
    dialog: pipDialog,
  };

  const journalEntries: JournalEntry[] = [
    {
      id: JOURNAL.library,
      title: 'The library’s order',
      text: 'Thistle says the index has forgotten the order of its symbols. The floating book has a torn translation page. I need Spark of Sight before I can wake the index. Moon, Eye, Flame, Leaf, Key — above, within, between, below, at the door.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.gate,
      title: 'Knowledge opens; wisdom lights',
      text: 'The academy gate is sealed. The plaque says: “Knowledge opens the way; wisdom lights the path.” The left statue carries a book, the right a lantern. I need a lantern for the pedestal, and Spark of Sight to read the marks on the statues.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.alchemy,
      title: 'A clear elixir',
      text: 'Rowan’s recipe page says: lavender first, then moonflower. Crush. Steep. Stir three times. I need a glass vial, and the cauldron will do the rest. Never stir four times.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.spellcraft,
      title: 'Intention, symbol, energy',
      text: 'The classroom mural shows earth at the root, water in the cup, air above the leaf, fire at the crown. The rune table wants the elements in that order. The practice wand is on a desk.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.nyx,
      title: 'A thread for Nyx',
      text: 'Nyx has lost her connection to the academy’s magic. A blue-spotted mushroom, crushed into a tincture with a glass vial and finished with a moonstone at Rowan’s cauldron, may bring her back.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.greenhouse,
      title: 'The sleeping greenhouse',
      text: 'Pip needs the fallen branches cleared with Whisperwind, the moonflower watered from the garden fountain, and the sunflower woken with a moonstone and Spark of Sight. The golden seed is the greenhouse’s heart.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.courtyard,
      title: 'Beyond the academy gate',
      text: 'The courtyard fountain is ringed by four empty pedestals. The ancient map says the stones remember the corners of the world. The sundial must be set to the sun’s path before the stair beneath the fountain will open.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.pedestals,
      title: 'The four elemental stones',
      text: 'The map marks four sockets: Earth, Fire, Water, Air. The stones are not in the academy grounds. They sleep in the Crystal Cavern, the Volcanic Forge, the Frozen Lake and the Storm Peak — places for the next part of the journey.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.observatory,
      title: 'The Observatory',
      text: 'Elowen’s star chart names the winter path: Crown, Cup, Key. Set the celestial clock in that order, then look through the great telescope.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.moonwell,
      title: 'The Moonwell',
      text: 'The Observatory stair opens onto a drowned chapel. Four stone lily cups wait around a black well. The inscription is too worn to read without Star Sight. Elowen’s voice said: “Bring the lilies when the water remembers.”',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.finale,
      title: 'The First Trial',
      text: 'The library is awake, the gate is open, and the greenhouse is alive again. I should return to Thistle, but the academy grounds beyond the gate are still waiting.',
      objective: false,
      initial: false,
    },
  ];

  const libraryQuest: QuestDefinition = {
    id: QUEST.library,
    title: 'Restore the Library Index',
    description: 'The Grand Library has forgotten its order. Find the translation, learn Spark of Sight, and wake the index.',
    initial: 'active',
    repeatable: false,
    stages: [
      {
        id: 'stage-wp-library',
        title: 'The Grand Library',
        text: 'Speak with Thistle, find the torn translation page, learn Spark of Sight, and restore the library index.',
        journalEntryId: JOURNAL.library,
        objectives: [
          { id: OBJ.talkThistle, text: 'Speak with Thistle about where to begin', optional: false, hint: 'Talk to Thistle at her desk in the Grand Library.' },
          { id: OBJ.translation, text: 'Find the torn translation page', optional: false, hint: 'Catch the floating book near the library shelves.' },
          { id: OBJ.spark, text: 'Learn Spark of Sight from Thistle', optional: false, hint: 'Bring the translation page to Thistle: talk to her about it, or select the page and use it on her.' },
          { id: OBJ.index, text: 'Restore the library index', optional: false, hint: 'Select Spark of Sight in your inventory and use it on the Library Index. Set the symbols to Moon, Eye, Flame, Leaf, Key.' },
        ],
        onEnter: [],
        onComplete: [],
      },
    ],
    rewards: [
      give(ITEM.key),
      setFlag('library_open'),
      say('narrator', 'The index settles into its old rhythm. A brass key slides across the desk toward you, and every inner door in the academy unlocks at once.'),
      score(100),
      journal(JOURNAL.library, 'complete'),
    ],
  };

  const gateQuest: QuestDefinition = {
    id: QUEST.gate,
    title: 'Open the Academy Gate',
    description: 'The entrance gate has been sealed since the academy fell. Read its clues and give it light.',
    initial: 'hidden',
    repeatable: false,
    stages: [
      {
        id: 'stage-wp-gate',
        title: 'The Academy Entrance',
        text: 'Read the plaque, reveal the symbols on the statues, place the lantern on the pedestal, and open the gate.',
        journalEntryId: JOURNAL.gate,
        objectives: [
          { id: OBJ.plaque, text: 'Read the stone plaque', optional: false, hint: 'The plaque lies before the gate. Read it.' },
          { id: OBJ.symbols, text: 'Reveal the hidden symbols on the statues', optional: false, hint: 'Cast Spark of Sight on both statues.' },
          { id: OBJ.lantern, text: 'Find the broken lantern in the ivy', optional: false, hint: 'Search the ivy to the right of the gate.' },
          { id: OBJ.pedestal, text: 'Place the lantern on the stone pedestal', optional: false, hint: 'Use the brass lantern on the pedestal beside the gate.' },
          { id: OBJ.gate, text: 'Open the gate with the correct symbols', optional: false, hint: 'Click the pedestal and set Knowledge before Wisdom.' },
        ],
        onEnter: [],
        onComplete: [],
      },
    ],
    rewards: [
      give(ITEM.seal),
      setFlag('academy_gate_opened'),
      setFlag('gate_complete'),
      say('narrator', 'A bronze seal falls from the gate’s lock into your hand. The path beyond is open, though the mist is not ready to show you where it leads.'),
      score(75),
      journal(JOURNAL.gate, 'complete'),
    ],
  };

  const alchemyQuest: QuestDefinition = {
    id: QUEST.alchemy,
    title: 'Learn Alchemy',
    description: 'Professor Rowan will teach you the first discipline if you can find her missing recipe and brew the Elixir of Clarity.',
    initial: 'hidden',
    repeatable: false,
    stages: [
      {
        id: 'stage-wp-alchemy',
        title: 'The Alchemy Laboratory',
        text: 'Speak with Rowan, find her loose recipe page, gather lavender and moonflower petals, find a vial, and brew the Elixir of Clarity.',
        journalEntryId: JOURNAL.alchemy,
        objectives: [
          { id: OBJ.talkRowan, text: 'Ask Professor Rowan to teach you alchemy', optional: false, hint: 'Talk to Rowan in the laboratory.' },
          { id: OBJ.recipe, text: 'Find the loose recipe page under the mortar', optional: false, hint: 'Search the worktable.' },
          { id: OBJ.lavender, text: 'Collect dried lavender from the cabinet', optional: false, hint: 'Open the ingredient cabinet.' },
          { id: OBJ.moonflower, text: 'Collect moonflower petals from the potion rack', optional: false, hint: 'Search the potion rack on the upper shelf.' },
          { id: OBJ.vial, text: 'Find a clean glass vial', optional: false, hint: 'Check the shallow drawer beneath the worktable.' },
          { id: OBJ.elixir, text: 'Brew the Elixir of Clarity', optional: false, hint: 'Combine lavender with moonflower petals in your inventory, then use the ingredients on the cauldron.' },
        ],
        onEnter: [],
        onComplete: [],
      },
    ],
    rewards: [
      give(ITEM.identify),
      give(ITEM.vial),
      setFlag('alchemy_learned'),
      say('narrator', 'Rowan watches the elixir settle. “Not bad. Now listen: a thing is not only what it looks like. Identify Ingredient will tell you the rest.”'),
      score(150),
      journal(JOURNAL.alchemy, 'complete'),
    ],
  };

  const spellcraftQuest: QuestDefinition = {
    id: QUEST.spellcraft,
    title: 'Learn Spellcraft',
    description: 'The classroom still remembers its lesson. Learn the three parts of a spell and wake the rune table.',
    initial: 'hidden',
    repeatable: false,
    stages: [
      {
        id: 'stage-wp-spellcraft',
        title: 'The Spellcraft Classroom',
        text: 'Read the chalkboard, take the practice wand, arrange the four elemental runes, and learn Whisperwind.',
        journalEntryId: JOURNAL.spellcraft,
        objectives: [
          { id: OBJ.chalkboard, text: 'Read the lesson on the chalkboard', optional: false, hint: 'The chalkboard is at the front of the classroom.' },
          { id: OBJ.wand, text: 'Take the practice wand', optional: false, hint: 'A wand lies across one of the desks.' },
          { id: OBJ.runes, text: 'Arrange the four elemental runes', optional: false, hint: 'Use the rune table. The mural gives the order: Earth, Water, Air, Fire.' },
          { id: OBJ.whisperwind, text: 'Learn Whisperwind', optional: false, hint: 'Solving the rune table will teach you the spell.' },
        ],
        onEnter: [],
        onComplete: [],
      },
    ],
    rewards: [
      setFlag('spellcraft_learned'),
      say('narrator', 'The chalkboard erases itself and writes one last line: “Ask the air, and it will answer.” You have learned Whisperwind.'),
      score(150),
      journal(JOURNAL.spellcraft, 'complete'),
    ],
  };

  const nyxQuest: QuestDefinition = {
    id: QUEST.nyx,
    title: 'Restore Nyx',
    description: 'The academy’s familiar has lost her connection to magic. Find the ingredients for a restoration potion.',
    initial: 'hidden',
    repeatable: false,
    stages: [
      {
        id: 'stage-wp-nyx',
        title: 'The Familiar’s Garden',
        text: 'Find Nyx, identify the right mushroom, find the moonstone under the bench, brew a restoration potion, and give it to her.',
        journalEntryId: JOURNAL.nyx,
        objectives: [
          { id: OBJ.findNyx, text: 'Find Nyx in the tree hollow', optional: false, hint: 'Search the tree hollow on the right side of the garden.' },
          { id: OBJ.mushroom, text: 'Identify and take the blue-spotted mushroom', optional: false, hint: 'Use Identify Ingredient on the mushroom circle, then choose the blue-spotted mushroom.' },
          { id: OBJ.moonstone, text: 'Find the moonstone under the stone bench', optional: false, hint: 'Search beneath the bench in the middle of the garden.' },
          { id: OBJ.potion, text: 'Brew the Familiar Restoration Potion', optional: false, hint: 'Combine the mushroom with a glass vial, then use the tincture on Rowan’s cauldron.' },
          { id: OBJ.restoreNyx, text: 'Give the restoration potion to Nyx', optional: false, hint: 'Select the Familiar Restoration Potion and use it on Nyx.' },
        ],
        onEnter: [],
        onComplete: [],
      },
    ],
    rewards: [
      setFlag('greenhouse_open'),
      say('narrator', 'Nyx stretches. The garden seems to lean toward her, and the greenhouse gate clicks open somewhere beyond the fountain.'),
      score(150),
      journal(JOURNAL.nyx, 'complete'),
    ],
  };

  const greenhouseQuest: QuestDefinition = {
    id: QUEST.greenhouse,
    title: 'Restore the Greenhouse',
    description: 'Pip’s greenhouse is fading. Clear the branches, water the moonflower, and wake the sleeping sunflower.',
    initial: 'hidden',
    repeatable: false,
    stages: [
      {
        id: 'stage-wp-greenhouse',
        title: 'The Greenhouse',
        text: 'Speak with Pip, clear the fallen branches, fill the watering can, water the moonflower, and wake the sunflower.',
        journalEntryId: JOURNAL.greenhouse,
        objectives: [
          { id: OBJ.talkPip, text: 'Speak with Pip about the greenhouse', optional: false, hint: 'Talk to Pip beside the sunflower.' },
          { id: OBJ.branches, text: 'Clear the fallen branches with Whisperwind', optional: false, hint: 'Select Whisperwind and use it on the fallen branches.' },
          { id: OBJ.fillCan, text: 'Fill the watering can at the garden fountain', optional: false, hint: 'Use the watering can on the fountain in the Familiar’s Garden.' },
          { id: OBJ.water, text: 'Water the moonflower', optional: false, hint: 'Use the full watering can on the moonflower plant.' },
          { id: OBJ.sunflower, text: 'Wake the sleeping sunflower', optional: false, hint: 'Use the moonstone on the sunflower, then cast Spark of Sight on it.' },
        ],
        onEnter: [],
        onComplete: [],
      },
    ],
    rewards: [
      give(ITEM.nature),
      setFlag('greenhouse_restored'),
      say('narrator', 'The sunflower opens fully. Light spills across the glass roof, and Pip laughs for the first time in a long while.'),
      say('narrator', 'Pip presses a hand to the soil. “The plants are talking again. You should hear them. They are mostly complaining, but still.” You have learned Speak with Nature.'),
      score(100),
      journal(JOURNAL.greenhouse, 'complete'),
      journal(JOURNAL.finale),
    ],
  };

  const pedestalQuest: QuestDefinition = {
    id: QUEST.pedestals,
    title: 'Restore the Four Pedestals',
    description: 'The courtyard fountain is ringed by four empty pedestals. Recover the elemental stones from beyond the academy grounds.',
    initial: 'hidden',
    repeatable: false,
    stages: [
      {
        id: 'stage-wp-courtyard',
        title: 'The Academy Courtyard',
        text: 'Read the ancient map, examine the four empty pedestals, and set the broken sundial to open the hidden stair.',
        journalEntryId: JOURNAL.courtyard,
        objectives: [
          { id: OBJ.courtyardMap, text: 'Read the ancient academy map', optional: false, hint: 'The map is sealed beneath glass on the left side of the courtyard.' },
          { id: OBJ.courtyardPedestals, text: 'Examine the four empty pedestals', optional: false, hint: 'The four pedestals stand to the right of the fountain.' },
          { id: OBJ.courtyardMessage, text: 'Set the sundial and reveal Elowen’s message', optional: false, hint: 'Use the ancient map’s rhyme on the broken sundial: East, South, West, North.' },
        ],
        onEnter: [],
        onComplete: [
          setFlag('pedestal_stage_ready'),
          say('narrator', 'The four sockets turn toward the fountain. The courtyard is ready for the elemental stones, but the map marks them far beyond the academy.'),
          score(25),
        ],
      },
      {
        id: 'stage-wp-pedestal-stones',
        title: 'The Four Elemental Stones',
        text: 'Find the Earth, Fire, Water and Air Stones in the four elemental trials.',
        journalEntryId: JOURNAL.pedestals,
        objectives: [
          { id: OBJ.earthStone, text: 'Recover the Earth Stone', optional: false, hint: 'The Earth Stone waits in the Crystal Cavern, in Chapter Four.' },
          { id: OBJ.fireStone, text: 'Recover the Fire Stone', optional: false, hint: 'The Fire Stone waits in the Volcanic Forge, in Chapter Four.' },
          { id: OBJ.waterStone, text: 'Recover the Water Stone', optional: false, hint: 'The Water Stone waits beneath the Frozen Lake, in Chapter Four.' },
          { id: OBJ.airStone, text: 'Recover the Air Stone', optional: false, hint: 'The Air Stone waits on the Storm Peak, in Chapter Four.' },
        ],
        onEnter: [],
        onComplete: [],
      },
    ],
    rewards: [],
  };

  const observatoryQuest: QuestDefinition = {
    id: QUEST.observatory,
    title: 'Read the Heavens',
    description: 'The Observatory’s clock has fallen out of order. Restore Elowen’s winter path and look through the great telescope.',
    initial: 'hidden',
    repeatable: false,
    stages: [
      {
        id: 'stage-wp-observatory',
        title: 'The Observatory',
        text: 'Use the Elixir of Clarity on the broken star chart, align the celestial clock, and look through the great telescope.',
        journalEntryId: JOURNAL.observatory,
        objectives: [
          { id: OBJ.chart, text: 'Reveal the writing on the broken star chart', optional: false, hint: 'Select the Elixir of Clarity and use it on the star chart.' },
          { id: OBJ.clock, text: 'Align the three rings of the celestial clock', optional: false, hint: 'The star chart names the winter path: Crown, Cup, Key.' },
          { id: OBJ.telescope, text: 'Look through the great telescope', optional: false, hint: 'Once the clock is aligned, use the telescope.' },
        ],
        onEnter: [],
        onComplete: [],
      },
    ],
    rewards: [
      give(ITEM.lens),
      give(ITEM.starSight),
      setFlag('star_sight_learned'),
      setFlag('observatory_solved'),
      say('narrator', 'The telescope folds a thread of starlight into a silver lens. You understand the pattern now. You have learned Star Sight.'),
      say('narrator', 'The Moonwell waits below the Observatory, but its stair is not yet open. Somewhere in the rafters, the raven mutters: “Next. Next.”'),
      score(200),
      journal(JOURNAL.observatory, 'complete'),
      journal(JOURNAL.moonwell),
    ],
  };

  const moonwellQuest: QuestDefinition = {
    id: QUEST.moonwell,
    title: 'Wake the Moonwell',
    description: 'The Moonwell has slept since the academy fell. Read its lunar rhyme, open the four lilies, and let the water remember the sky.',
    initial: 'hidden',
    repeatable: false,
    stages: [
      {
        id: 'stage-wp-moonwell',
        title: 'The Moonwell',
        text: 'Reveal the lunar rhyme on the silver inscription, set the four lily cups to the correct moon phases, and touch the woken water.',
        journalEntryId: JOURNAL.moonwell,
        objectives: [
          { id: OBJ.moonwellRhyme, text: 'Reveal the lunar rhyme on the silver inscription', optional: false, hint: 'Select Star Sight and use it on the silver inscription beside the well.' },
          { id: OBJ.moonwellLilies, text: 'Set the four lunar lilies to the phases in the rhyme', optional: false, hint: 'Use the Celestial Lens on the Lunar Lily Dial. The rhyme begins in darkness: New Moon, Waxing Crescent, Full Moon, Waning Crescent.' },
          { id: OBJ.moonwellWater, text: 'Touch the woken Moonwell water', optional: false, hint: 'Once the lilies are open, touch the water in the center of the well.' },
        ],
        onEnter: [],
        onComplete: [],
      },
    ],
    rewards: [
      give(ITEM.moonwater),
      setFlag('moonwell_solved'),
      say('narrator', 'The well rises without spilling. Moonlight threads through the water and settles into a glass vial in your hand.'),
      say('narrator', 'Elowen’s voice fades: “The first turning is complete. The stones are next.” The raven fluffs its feathers and looks toward the sealed door.'),
      score(200),
      journal(JOURNAL.moonwell, 'complete'),
      journal(JOURNAL.finale),
    ],
  };

  return {
    version: 1,
    name: 'The Witch’s Path',
    author: 'A Quest Forge original',
    resolution: { width: 640, height: 360 },
    startRoomId: ROOM.library,
    showScore: true,
    walkSpeed: 112,
    titleScreen: {
      subtitle: 'The Academy — Chapters One through Three',
      background: libraryBg,
      musicId: null,
      showAuthor: true,
    },
    audio: [],
    cursors: {},
    depthScale: { enabled: true, min: 0.82, max: 1.06 },
    combinations: [
      {
        id: 'combo-wp-elixir-ingredients',
        itemA: ITEM.lavender,
        itemB: ITEM.moonflower,
        resultItemId: ITEM.ingredients,
        removeA: true,
        removeB: true,
        actions: [
          say('narrator', 'You crush the lavender and moonflower petals together. The scent is cool and green, like a window opened in a sickroom.'),
          score(5),
        ],
      },
      {
        id: 'combo-wp-familiar-tincture',
        itemA: ITEM.mushroom,
        itemB: ITEM.vial,
        resultItemId: ITEM.tincture,
        removeA: true,
        removeB: true,
        actions: [
          say('narrator', 'You crush the blue-spotted mushroom into the vial. The tincture turns moss-green and begins to hum.'),
          score(5),
        ],
      },
    ],
    textSpeed: 32,
    autoAdvance: false,
    reducedMotion: false,
    footstepSoundId: null,
    variables: [
      { name: 'knowledge', type: 'number', initial: 0 },
      { name: 'reputation', type: 'number', initial: 0 },
    ],
    scripts: [],
    assets: [],
    journal: journalEntries,
    activities: [libraryActivity, gateActivity, runeActivity, sundialActivity, clockActivity, lunarLilyActivity],
    quests: [libraryQuest, gateQuest, alchemyQuest, spellcraftQuest, nyxQuest, greenhouseQuest, pedestalQuest, observatoryQuest, moonwellQuest],
    rooms: [roomLibrary, roomEntrance, roomLab, roomClassroom, roomGarden, roomGreenhouse, roomCourtyard, roomObservatory, roomMoonwell],
    characters: [player, thistle, rowan, nyx, pip],
    items,
  };
}