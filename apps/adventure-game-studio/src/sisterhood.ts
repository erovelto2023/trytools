import type {
  Action,
  ActivityDefinition,
  ActivityCard,
  ActivityEncounter,
  CardAbility,
  Character,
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
import { newCharacter, newItem, emptyInteractions } from './lib/defaults';
import { characterArt } from './demoAssets';
import { tarotCardArt } from './sisterhoodCardArt';
import {
  ashArchiveBackground,
  crystalGrottoBackground,
  lanternHouseBackground,
  moonGardenBackground,
  phoenixCircleBackground,
  sisterhoodIcons,
} from './sisterhoodArt';

const poly = (...points: [number, number][]): Vec[] => points.map(([x, y]) => ({ x, y }));
const act = (type: Action['type'], props: Record<string, unknown>): Action =>
  ({ id: uid('act'), type, ...props }) as Action;

const say = (speaker: string, text: string): Action => act('say', { speaker, text });
const give = (itemId: string): Action => act('giveItem', { itemId });
const remove = (itemId: string): Action => act('removeItem', { itemId });
const setFlag = (flag: string, value = true): Action => act('setFlag', { flag, value });
const score = (amount: number): Action => act('addScore', { amount });
const goTo = (roomId: string, x: number, y: number): Action => act('goToRoom', { roomId, x, y });
const transition = (style: 'fade' | 'wipe', ms = 500): Action => act('transition', { style, ms });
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
  moonstone: 'item-moonstone',
  shears: 'item-shears',
  rosemary: 'item-rosemary',
  lavender: 'item-lavender',
  mugwort: 'item-mugwort',
  herbBundle: 'item-herb-bundle',
  moonBlend: 'item-moon-blend',
  moonTea: 'item-moon-tea',
  ashenPage: 'item-ashen-page',
  feather: 'item-phoenix-feather',
};

const ROOMS = {
  lantern: 'room-lantern-house',
  garden: 'room-moon-garden',
  archive: 'room-ash-archive',
  grotto: 'room-crystal-grotto',
  circle: 'room-phoenix-circle',
};

const CHARS = {
  rowan: 'char-rowan',
  maren: 'char-maren',
  briar: 'char-briar',
  ione: 'char-ione',
  keeper: 'char-keeper',
};

const JOURNAL = {
  lantern: 'journal-lantern-house',
  garden: 'journal-moon-garden',
  archive: 'journal-ash-archive',
  grotto: 'journal-crystal-grotto',
  circle: 'journal-phoenix-circle',
};

const ACTIVITY = {
  crystal: 'activity-crystal-alignment',
  tarot: 'activity-tarot-trial',
  mystery: 'activity-hollow-manor',
};

const QUEST = 'quest-rising-phoenix';
const OBJ = {
  speak: 'objective-speak-maren',
  moonstone: 'objective-take-moonstone',
  rosemary: 'objective-gather-rosemary',
  lavender: 'objective-gather-lavender',
  mugwort: 'objective-gather-mugwort',
  brew: 'objective-brew-tea',
  page: 'objective-recover-page',
  crystals: 'objective-align-crystals',
  tarot: 'objective-tarot-trial',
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

const abilityColors: Record<CardAbility, string> = {
  strike: '#e879a6',
  mend: '#4fd1c5',
  ward: '#9db4ff',
  insight: '#c4a7ff',
  wild: '#f0b429',
};

const majorArcana: { label: string; value: number; ability: CardAbility; power: number; text: string }[] = [
  { label: 'The Fool', value: 0, ability: 'wild', power: 5, text: 'A step into the unknown. Wild: it resonates with every encounter.' },
  { label: 'The Magician', value: 1, ability: 'wild', power: 7, text: 'Will made visible. Wild, and strong enough to turn a trial.' },
  { label: 'The High Priestess', value: 2, ability: 'insight', power: 7, text: 'The veil between knowing and guessing. Draw deeper into the deck.' },
  { label: 'The Empress', value: 3, ability: 'mend', power: 8, text: 'Growth, shelter and a full table. Restore what the road has taken.' },
  { label: 'The Emperor', value: 4, ability: 'ward', power: 8, text: 'A wall is not a cage. Raise Ward against what comes.' },
  { label: 'The Hierophant', value: 5, ability: 'insight', power: 6, text: 'Old knowledge, passed hand to hand. Look for the hidden seam.' },
  { label: 'The Lovers', value: 6, ability: 'mend', power: 7, text: 'A choice made together. Healing is also a form of courage.' },
  { label: 'The Chariot', value: 7, ability: 'strike', power: 9, text: 'Momentum at last. Strike before the moment passes.' },
  { label: 'Strength', value: 8, ability: 'strike', power: 9, text: 'Not the loudest force, but the one that does not let go.' },
  { label: 'The Hermit', value: 9, ability: 'insight', power: 6, text: 'A lamp in the dark. The next card is closer than it seems.' },
  { label: 'Wheel of Fortune', value: 10, ability: 'wild', power: 8, text: 'The wheel turns for everyone. Wild: take the opening it gives.' },
  { label: 'Justice', value: 11, ability: 'ward', power: 7, text: 'A clear edge between what is owed and what is taken.' },
  { label: 'The Hanged Man', value: 12, ability: 'ward', power: 8, text: 'The pause before the answer. Hold the line and see.' },
  { label: 'Death', value: 13, ability: 'strike', power: 11, text: 'An ending that makes room. Strike at what has already ended.' },
  { label: 'Temperance', value: 14, ability: 'mend', power: 8, text: 'Two waters mixed without spilling. Balance restores.' },
  { label: 'The Devil', value: 15, ability: 'strike', power: 10, text: 'Power with a chain attached. The strike is real; so is the cost.' },
  { label: 'The Tower', value: 16, ability: 'strike', power: 12, text: 'What cannot stand must fall. The loudest card in the deck.' },
  { label: 'The Star', value: 17, ability: 'mend', power: 9, text: 'Hope after the storm. Restore more than you thought possible.' },
  { label: 'The Moon', value: 18, ability: 'insight', power: 8, text: 'A path that only appears sideways. Insight finds it.' },
  { label: 'The Sun', value: 19, ability: 'wild', power: 10, text: 'Nothing hidden, nothing wasted. Wild and bright.' },
  { label: 'Judgement', value: 20, ability: 'wild', power: 9, text: 'A call answered from the other side of fear. Wild.' },
  { label: 'The World', value: 21, ability: 'wild', power: 12, text: 'The circle complete. Wild, and the strongest card in the spread.' },
];

const suitAbilities: Record<string, CardAbility> = {
  Wands: 'strike',
  Cups: 'mend',
  Swords: 'insight',
  Pentacles: 'ward',
};

const tarotCards: ActivityCard[] = majorArcana.map((card) => ({
  id: `tarot-${card.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  label: card.label,
  suit: 'Major Arcana',
  value: card.value,
  art: tarotCardArt(card.label, 'Major Arcana', abilityColors[card.ability]),
  color: abilityColors[card.ability],
  ability: card.ability,
  power: card.power,
  cost: 2,
  reversedPower: Math.max(1, card.power - 2),
  text: card.text,
}));

const minorRanks = [
  { rank: 'Ace', value: 1, power: 6 },
  { rank: 'Two', value: 2, power: 4 },
  { rank: 'Three', value: 3, power: 5 },
  { rank: 'Four', value: 4, power: 6 },
];

for (const suit of Object.keys(suitAbilities)) {
  for (const rank of minorRanks) {
    const ability = suitAbilities[suit];
    tarotCards.push({
      id: `tarot-${rank.rank.toLowerCase()}-of-${suit.toLowerCase()}`,
      label: `${rank.rank} of ${suit}`,
      suit,
      value: rank.value,
      art: tarotCardArt(`${rank.rank} of ${suit}`, suit, abilityColors[ability]),
      color: abilityColors[ability],
      ability,
      power: rank.power,
      cost: 1,
      reversedPower: Math.max(1, rank.power - 2),
      text: `${suit} ${ability}. Match the encounter's suit to double this card's power.`,
    });
  }
}

const tarotStartingHand = ['The Star', 'Ace of Wands', 'Ace of Cups', 'Ace of Swords', 'Ace of Pentacles'];
const tarotDeck = tarotCards.map((card) => card.label).filter((label) => !tarotStartingHand.includes(label));

const tarotEncounters: ActivityEncounter[] = [
  {
    id: 'veil-encounter-wilds',
    name: 'The Briar Gate',
    realm: 'The Enchanted Wilds',
    description: 'The path has grown teeth. A wall of thorn and green light asks whether you remember how to begin.',
    suit: 'Wands',
    difficulty: 8,
    damage: 2,
    shadow: 1,
    reward: 'The briars part. A road of wet leaves opens toward the ash.',
  },
  {
    id: 'veil-encounter-ash',
    name: 'The Hollow Knight',
    realm: 'The Kingdom of Ash',
    description: 'A suit of blackened armor kneels in a field of broken banners. It rises when it hears you breathe.',
    suit: 'Swords',
    difficulty: 10,
    damage: 3,
    shadow: 1,
    reward: 'The knight kneels again. Beneath its gauntlet is a key of warm iron.',
  },
  {
    id: 'veil-encounter-astral',
    name: 'The Silver Sphinx',
    realm: 'The Astral Expanse',
    description: 'A creature of mirror and starlight asks a question with no words. The answer must be felt.',
    suit: 'Cups',
    difficulty: 10,
    damage: 3,
    shadow: 1,
    reward: 'The sphinx dissolves into a stair of soft light. Somewhere above, a door opens.',
  },
  {
    id: 'veil-encounter-shadowlands',
    name: 'The Gate of Bones',
    realm: 'The Shadowlands',
    description: 'The last gate is built from everything you refused to carry. It will not move for force alone.',
    suit: 'Pentacles',
    difficulty: 12,
    damage: 3,
    shadow: 1,
    reward: 'The gate remembers your name and lets you through.',
  },
  {
    id: 'veil-encounter-guardian',
    name: 'The Shadow Guardian',
    realm: 'The Heart of the Veil',
    description: 'A shape made of every tangled thread. It has been waiting for a Seeker with enough light to see it clearly.',
    suit: 'Any',
    difficulty: 26,
    damage: 4,
    shadow: 2,
    reward: 'The threads come loose. The Veil breathes again.',
  },
];

function memberDialog() {
  return [
    {
      id: 'topic-maren-begin',
      option: 'Where do I begin?',
      condition: { type: 'none' as const, key: '' },
      once: true,
      actions: [
        say(CHARS.maren, 'Begin with what is already here. The moonstone on the altar. The garden shears on the worktable.'),
        say(CHARS.maren, 'A witch does not force the Craft. She notices, she listens, and then she acts.'),
        say(CHARS.maren, 'Take the stone. Cut only what the garden offers. Come back when you have both.'),
        completeObjective(QUEST, OBJ.speak),
      ],
    },
    {
      id: 'topic-maren-sisterhood',
      option: 'What is the Sisterhood?',
      condition: { type: 'none' as const, key: '' },
      once: true,
      actions: [
        say(CHARS.maren, 'Not a throne. A circle. We are the ones who keep the kettle on for each other.'),
        say(CHARS.maren, 'The Rising Phoenix is not a promise that nothing burns. It is a promise that we return.'),
        say(CHARS.maren, 'You do not have to be finished to belong here, Rowan. You only have to be willing.'),
      ],
    },
    {
      id: 'topic-maren-why',
      option: 'Why did you choose me?',
      condition: { type: 'none' as const, key: '' },
      once: true,
      actions: [
        say(CHARS.maren, 'I did not choose you. The circle felt you listening.'),
        choice('The old witch waits, kettle steaming between you.', [
          [
            'Because I want to belong.',
            [
              addVariable('courage', 1),
              say(CHARS.maren, 'Belonging is a good beginning. It is not the whole story, but it is a true one.'),
            ],
          ],
          [
            'Because I need to understand what I am.',
            [
              addVariable('courage', 1),
              say(CHARS.maren, 'Then you are already asking the right question. The Craft rarely answers with a single word.'),
            ],
          ],
        ]),
      ],
    },
    {
      id: 'topic-maren-stone',
      option: 'I found the moonstone.',
      condition: { type: 'flag' as const, key: 'moonstone_taken' },
      once: true,
      actions: [
        say(CHARS.maren, 'Good. Hold it when the ground feels far away. It remembers the sky for you.'),
        completeObjective(QUEST, OBJ.speak),
        ifFlag('moonstone_taken', true, [say(CHARS.maren, 'The garden will open for you now. Ask before you take, and thank what gives.')]),
      ],
    },
    {
      id: 'topic-maren-garden',
      option: 'The garden is open.',
      condition: { type: 'flag' as const, key: 'garden_open' },
      once: true,
      actions: [
        say(CHARS.maren, 'Briar tends the beds. Tell them I sent you, and do not touch the white flowers unless they say so.'),
      ],
    },
  ];
}

export function createSisterhoodProject(): Project {
  const icons = sisterhoodIcons();
  const lanternBg = lanternHouseBackground();
  const gardenBg = moonGardenBackground();
  const archiveBg = ashArchiveBackground();
  const grottoBg = crystalGrottoBackground();
  const circleBg = phoenixCircleBackground();

  const rowanArt = characterArt('rowan', {
    skin: '#d8a47f',
    shirt: '#7b4b8a',
    hair: '#2b1b2e',
    accent: '#f0b429',
    coat: '#3a2544',
    style: 'bob',
  });
  const marenArt = characterArt('maren', {
    skin: '#c98f6b',
    shirt: '#3f6b5a',
    hair: '#8f877b',
    accent: '#c9a24a',
    coat: '#2c3a35',
    style: 'bun',
  });
  const briarArt = characterArt('briar', {
    skin: '#b97d5a',
    shirt: '#4f7a45',
    hair: '#6b3f2a',
    accent: '#e879a6',
    coat: '#2e4a33',
    style: 'short',
  });
  const ioneArt = characterArt('ione', {
    skin: '#e0b18f',
    shirt: '#5a4a7a',
    hair: '#1f1b2a',
    accent: '#9db4ff',
    coat: '#302b45',
    style: 'long',
  });
  const keeperArt = characterArt('keeper', {
    skin: '#9aa7b8',
    shirt: '#3f5f6b',
    hair: '#d9e2ec',
    accent: '#4fd1c5',
    coat: '#243640',
    style: 'hood',
  });

  const items: Item[] = [
    {
      ...newItem('Moonstone'),
      id: ITEMS.moonstone,
      color: '#9db4ff',
      description: 'A smooth blue stone that holds the cool of the night sky.',
      lookText: 'A moonstone, pale as breath on glass. When you close your hand around it, your pulse slows.',
      icon: icons.moonstone,
    },
    {
      ...newItem('Garden Shears'),
      id: ITEMS.shears,
      color: '#b8c0c8',
      description: 'Small, sharp shears for taking only what is offered.',
      lookText: 'The blades are clean and well kept. There is a tiny moon stamped into the handle.',
      icon: icons.shears,
    },
    {
      ...newItem('Rosemary'),
      id: ITEMS.rosemary,
      color: '#8fb78a',
      description: 'A sprig of rosemary for remembrance and clear sight.',
      lookText: 'Rosemary. The scent is sharp and green, like rain on stone. It asks you to remember.',
      icon: icons.rosemary,
    },
    {
      ...newItem('Lavender'),
      id: ITEMS.lavender,
      color: '#9b7fbf',
      description: 'A bundle of lavender for calm and gentle boundaries.',
      lookText: 'Lavender, soft and purple. It smells like clean sheets and a door left open on purpose.',
      icon: icons.lavender,
    },
    {
      ...newItem('Mugwort'),
      id: ITEMS.mugwort,
      color: '#7f9b6a',
      description: 'A leaf of mugwort for dreaming and the moon-road.',
      lookText: 'Mugwort. The underside of each leaf is silver, as if it has been listening to the moon.',
      icon: icons.mugwort,
    },
    {
      ...newItem('Herb Bundle'),
      id: ITEMS.herbBundle,
      color: '#8fb78a',
      description: 'Rosemary and lavender, bound together with garden twine.',
      lookText: 'A neat bundle of rosemary and lavender. The scents braid together when you breathe them in.',
      icon: icons.herbBundle,
    },
    {
      ...newItem('Moon Blend'),
      id: ITEMS.moonBlend,
      color: '#9b7fbf',
      description: 'Rosemary, lavender and mugwort, blended for the cauldron.',
      lookText: 'A small bowl of loose herbs. The moon-road and the hearth, held in the same handful.',
      icon: icons.moonBlend,
    },
    {
      ...newItem('Moon Tea'),
      id: ITEMS.moonTea,
      color: '#b9c9ff',
      description: 'A warm, silver-blue tea brewed from the garden’s three gifts.',
      lookText: 'The tea steams in a small cup. It smells of rosemary, lavender and rain. Ione will want this.',
      icon: icons.moonTea,
    },
    {
      ...newItem('Ashen Page'),
      id: ITEMS.ashenPage,
      color: '#e6dcc2',
      description: 'A page from the Book of Becoming, warm despite the cold archive.',
      lookText: 'The page is singed at one corner but whole. A line of ink reads: “What rises must first remember its own fire.”',
      icon: icons.ashenPage,
    },
    {
      ...newItem('Phoenix Feather'),
      id: ITEMS.feather,
      color: '#f0b429',
      description: 'A feather of impossible warmth, given by the grotto.',
      lookText: 'The feather is warm and weightless. Its colours shift between ember, gold and deep green.',
      icon: icons.phoenixFeather,
    },
  ];

  const rowan: Character = {
    ...newCharacter('Rowan', true),
    ...rowanArt,
    id: CHARS.rowan,
    shirtColor: '#7b4b8a',
    hairColor: '#2b1b2e',
    height: 74,
    speechColor: '#f0b429',
    startRoomId: ROOMS.lantern,
    startPos: { x: 320, y: 330 },
    interactions: interactions({
      look: [say('narrator', 'Rowan Vale, young witch, wearing her grandmother’s ring and a coat full of pockets.')],
    }),
  };

  const maren: Character = {
    ...newCharacter('Maren', false),
    ...marenArt,
    id: CHARS.maren,
    shirtColor: '#3f6b5a',
    hairColor: '#8f877b',
    height: 70,
    speechColor: '#c9a24a',
    startRoomId: ROOMS.lantern,
    startPos: { x: 468, y: 314 },
    facing: 'left',
    interactions: interactions({
      look: [say('narrator', 'Maren Ash, keeper of the lantern house. Her hands smell of rosemary and woodsmoke.')],
      interact: [
        ifFlag('garden_open', true, [
          say(CHARS.maren, 'The garden is listening. So is the kettle. Go on, Rowan. I will be here when you come back.'),
        ], [
          say(CHARS.maren, 'The altar first. The moonstone is waiting. Then the shears. The Craft is not a race.'),
        ]),
      ],
    }),
    dialog: memberDialog(),
  };

  const briar: Character = {
    ...newCharacter('Briar', false),
    ...briarArt,
    id: CHARS.briar,
    shirtColor: '#4f7a45',
    hairColor: '#6b3f2a',
    height: 68,
    speechColor: '#e879a6',
    startRoomId: ROOMS.garden,
    startPos: { x: 560, y: 318 },
    facing: 'left',
    wander: true,
    wanderRadius: 28,
    interactions: interactions({
      look: [say('narrator', 'Briar Thorne, garden witch, with soil beneath their nails and a laugh tucked behind their teeth.')],
      interact: [say(CHARS.briar, 'Mind the beds. The plants bite back when they are rushed.')],
    }),
    dialog: [
      {
        id: 'topic-briar-gifts',
        option: 'Which plants do I need?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.briar, 'Rosemary for remembering. Lavender for boundaries. Mugwort for the moon-road.'),
          say(CHARS.briar, 'Cut one sprig of each. No more. The garden gives to those who leave something growing.'),
          say(CHARS.briar, 'And use the shears, not your hands. Roots remember being pulled.'),
        ],
      },
      {
        id: 'topic-briar-cauldron',
        option: 'What do I do with them?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.briar, 'Combine them in your inventory first. Rosemary with lavender, then the bundle with mugwort.'),
          say(CHARS.briar, 'Once you have a finished moon blend, use it on the cauldron in the center of the path. The water does the rest.'),
          say(CHARS.briar, 'Moon tea opens the quiet parts of a person. Ione will trade you something for it.'),
        ],
      },
      {
        id: 'topic-briar-who',
        option: 'Who are you?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.briar, 'Briar. I keep the garden, the bees, and the gossip. Mostly the garden.'),
          say(CHARS.briar, 'Maren says you are the new seed. I say we will see what you grow into.'),
        ],
      },
      {
        id: 'topic-briar-after',
        option: 'The tea is ready.',
        condition: { type: 'flag', key: 'tea_brewed' },
        once: true,
        actions: [say(CHARS.briar, 'Then take it to Ione in the archive. She has been waiting for someone with steady hands.')],
      },
    ],
  };

  const ione: Character = {
    ...newCharacter('Ione', false),
    ...ioneArt,
    id: CHARS.ione,
    shirtColor: '#5a4a7a',
    hairColor: '#1f1b2a',
    height: 72,
    speechColor: '#9db4ff',
    startRoomId: ROOMS.archive,
    startPos: { x: 470, y: 318 },
    facing: 'left',
    interactions: interactions({
      look: [say('narrator', 'Ione Quill, archive keeper. Ink stains her fingers; her gaze keeps returning to a locked drawer.')],
      interact: [say(CHARS.ione, 'The archive is not haunted. It is simply full of things that refuse to be forgotten.')],
      use: {
        [ITEMS.moonTea]: [
          ifFlag('ione_trusts', false, [
            remove(ITEMS.moonTea),
            say(CHARS.ione, 'Moon tea. You brewed it yourself?'),
            say(CHARS.ione, 'Rosemary, lavender, mugwort. The old trio. Sit. Ask.'),
            setFlag('ione_trusts'),
            give(ITEMS.ashenPage),
            completeObjective(QUEST, OBJ.page),
            journal(JOURNAL.archive, 'complete'),
            score(15),
          ], [say(CHARS.ione, 'I still have the cup you gave me. Some warmth lasts longer than tea.')]),
        ],
      },
    }),
    dialog: [
      {
        id: 'topic-ione-tea',
        option: 'I brought you moon tea.',
        condition: { type: 'hasItem', key: ITEMS.moonTea },
        once: false,
        actions: [
          remove(ITEMS.moonTea),
          ifFlag('ione_trusts', false, [
            say(CHARS.ione, 'Ah. The garden still remembers how to give.'),
            say(CHARS.ione, 'I have something for you. A page the fire refused to take.'),
            setFlag('ione_trusts'),
            give(ITEMS.ashenPage),
            completeObjective(QUEST, OBJ.page),
            journal(JOURNAL.archive, 'complete'),
            score(15),
          ], [say(CHARS.ione, 'You have already given me more than tea, Rowan. Keep the cup. I have the page.')]),
        ],
      },
      {
        id: 'topic-ione-page',
        option: 'What is the ashen page?',
        condition: { type: 'flag', key: 'ione_trusts' },
        once: true,
        actions: [
          say(CHARS.ione, 'A page from the Book of Becoming. Every generation writes one line and burns the rest.'),
          say(CHARS.ione, 'This line is yours to carry: “What rises must first remember its own fire.”'),
          say(CHARS.ione, 'The crystal grotto will open for you now. The keeper there does not like visitors. Be honest with it.'),
        ],
      },
      {
        id: 'topic-ione-who',
        option: 'Who are you?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.ione, 'Ione Quill. I keep the archive, the index, and the names of everyone who has ever asked the Craft for help.'),
          say(CHARS.ione, 'Most people want power. Fewer want responsibility. The book remembers the difference.'),
        ],
      },
      {
        id: 'topic-ione-sisterhood',
        option: 'The Sisterhood?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.ione, 'We are not all witches. We are not all women. We are not all anything except willing.'),
          say(CHARS.ione, 'The Phoenix chose us because we kept choosing each other. That is the whole mystery, really.'),
        ],
      },
    ],
  };

  const keeper: Character = {
    ...newCharacter('The Keeper', false),
    ...keeperArt,
    id: CHARS.keeper,
    shirtColor: '#3f5f6b',
    hairColor: '#d9e2ec',
    height: 78,
    speechColor: '#4fd1c5',
    startRoomId: ROOMS.grotto,
    startPos: { x: 520, y: 320 },
    facing: 'left',
    interactions: interactions({
      look: [say('narrator', 'The Keeper is tall and pale, carved from the same hush as the crystals. Its eyes reflect the pool.')],
      interact: [say(CHARS.keeper, 'The grotto remembers every hand that enters. Yours is warm. That is a good sign.')],
    }),
    dialog: [
      {
        id: 'topic-keeper-place',
        option: 'What is this place?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.keeper, 'A place between the tide and the stone. The crystals hold what the moon tells them.'),
          say(CHARS.keeper, 'They have been out of step since the last Phoenix burned. Put them back in the old order.'),
        ],
      },
      {
        id: 'topic-keeper-order',
        option: 'How do I align the crystals?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.keeper, 'New moon. Waxing. Full. Waning. The wheel turns in that order, always.'),
          say(CHARS.keeper, 'Touch the altar when you are ready. The crystals will do the rest.'),
        ],
      },
      {
        id: 'topic-keeper-beyond',
        option: 'What waits beyond?',
        condition: { type: 'none', key: '' },
        once: true,
        actions: [
          say(CHARS.keeper, 'The Phoenix Circle. A table, a deck, and a question you have been avoiding.'),
          say(CHARS.keeper, 'The cards do not predict. They remember. Let them.'),
        ],
      },
    ],
  };

  const crystalActivity: ActivityDefinition = {
    id: ACTIVITY.crystal,
    name: 'Crystal Alignment',
    kind: 'puzzle',
    mode: 'modal',
    title: 'The Grotto’s Memory',
    instructions: 'The crystals have forgotten the moon’s order. Put the phases back into the turning of the wheel.',
    widgets: [
      {
        id: 'widget-moon-phases',
        type: 'sequence',
        label: 'Moon phases',
        options: ['New Moon', 'Waxing Moon', 'Full Moon', 'Waning Moon'],
      },
    ],
    checks: [
      {
        type: 'sequence',
        widgetId: 'widget-moon-phases',
        value: ['New Moon', 'Waxing Moon', 'Full Moon', 'Waning Moon'],
      },
    ],
    matchMode: 'all',
    attempts: 3,
    allowRetry: true,
    successText: 'The crystals take up the old rhythm. The grotto exhales, and a phoenix feather drifts down from the dark.',
    failureText: 'The crystals flicker out of step. The wheel does not turn backward. Try again from the new moon.',
  };

  const tarotActivity: ActivityDefinition = {
    id: ACTIVITY.tarot,
    name: 'The Veil',
    kind: 'cards',
    mode: 'fullscreen',
    title: 'The Veil: The Phoenix Circle',
    instructions:
      'Four realms have fallen into Shadow, and the Shadow Guardian waits at the heart of the Veil. Click a card to play it. Match the encounter’s suit to double its power: Wands strike, Cups mend, Swords grant insight and Pentacles raise Ward. Major Arcana are wild. Energy carries between encounters. End your turn to restore it, but the encounter answers with damage and Shadow.',
    widgets: [],
    checks: [],
    matchMode: 'all',
    attempts: 1,
    allowRetry: true,
    successText: 'The Shadow Guardian comes apart into threads of old fear. The Veil opens, and every realm breathes at once.',
    failureText: 'The Shadow reaches the last thread. The Veil closes, but the cards remember the shape of your courage. Try again.',
    cardGame: {
      cards: tarotCards,
      deck: tarotDeck,
      startingHand: tarotStartingHand,
      handSize: 5,
      rules: [],
      targetScore: 10,
      maxTurns: 0,
      shuffle: true,
      mode: 'adventure',
      startingHealth: 22,
      startingEnergy: 3,
      shadowLimit: 10,
      reverseChance: 15,
      encounters: tarotEncounters,
    },
  };

  const mysteryActivity: ActivityDefinition = {
    id: ACTIVITY.mystery,
    name: 'The Hollow Manor',
    kind: 'cards',
    mode: 'fullscreen',
    title: 'The Hollow Manor: A Tarot Mystery',
    instructions:
      'A guest has vanished from the Hollow Manor, and the household will not speak plainly. One suspect, one room, one object and one motive are the truth. Choose one card in every category, then accuse. Each accusation tells you how many choices are correct, never which. Click a category header or one of its cards to focus it, then spend a tarot ability. Each ability can be used once.',
    widgets: [],
    checks: [],
    matchMode: 'all',
    attempts: 1,
    allowRetry: true,
    successText:
      'The accusation holds. The household exhales, and the Hollow Manor finally lets its guest go. Ione closes the case file with a quiet, satisfied snap.',
    failureText:
      'Too many false accusations. The household closes ranks, the candles gutter, and the Hollow Manor keeps its secret.',
    cardGame: {
      cards: [],
      deck: [],
      startingHand: [],
      handSize: 5,
      rules: [],
      targetScore: 1,
      maxTurns: 0,
      shuffle: false,
      mode: 'mystery',
      mystery: {
        maxTurns: 8,
        categories: [
          {
            id: 'mystery-suspects',
            label: 'Suspects',
            cards: ['The Gardener', 'The Medium', 'The Heir', 'The Physician', 'The Housekeeper'],
          },
          {
            id: 'mystery-locations',
            label: 'Rooms',
            cards: ['The Library', 'The Conservatory', 'The Cellar', 'The Chapel', 'The Long Gallery'],
          },
          {
            id: 'mystery-objects',
            label: 'Objects',
            cards: ['A Silver Key', 'A Black Candle', 'A Bone Needle', 'A Brass Letter Opener', 'A Cracked Mirror'],
          },
          {
            id: 'mystery-motives',
            label: 'Motives',
            cards: ['A Debt', 'A Betrayal', 'An Inheritance', 'A Broken Promise', 'Jealousy'],
          },
        ],
        abilities: [
          {
            id: 'mystery-ability-priestess',
            label: 'The High Priestess',
            description: 'Reveal the true card in the focused category.',
            effect: 'reveal',
          },
          {
            id: 'mystery-ability-hermit',
            label: 'The Hermit',
            description: 'Rule out one false card in the focused category.',
            effect: 'eliminate',
          },
          {
            id: 'mystery-ability-wheel',
            label: 'Wheel of Fortune',
            description: 'Gain one extra accusation.',
            effect: 'extra-turn',
          },
        ],
      },
    },
  };

  const brewMoonTeaActions: Action[] = [
    remove(ITEMS.moonBlend),
    say('narrator', 'You tip the finished blend into the water. The cauldron accepts it without a sound.'),
    say('narrator', 'Silver steam gathers. When it clears, a small cup of moon tea rests on the rim.'),
    give(ITEMS.moonTea),
    setFlag('tea_brewed'),
    completeObjective(QUEST, OBJ.brew),
    journal(JOURNAL.garden, 'complete'),
    score(20),
  ];

  const checkAllHerbs: Action[] = [
    ifFlag('rosemary_taken', true, [
      ifFlag('lavender_taken', true, [
        ifFlag('mugwort_taken', true, [
          setFlag('herbs_gathered'),
          say('narrator', 'Three gifts lie in your hands: rosemary, lavender and mugwort. Combine them in your inventory, then bring the finished blend to the cauldron.'),
        ]),
      ]),
    ]),
  ];

  const roomOne: Room = {
    id: ROOMS.lantern,
    name: 'Level 1 — The Lantern House',
    description: 'A warm cottage at the edge of the village, full of herbs, candle smoke and unfinished lessons.',
    background: lanternBg,
    placeholder: '#2a1d2b',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([28, 294], [614, 294], [614, 354], [28, 354])],
    walkBehind: [{ polygon: poly([238, 232], [398, 232], [398, 302], [238, 302]), baseline: 302 }],
    playerStart: { x: 320, y: 330 },
    onEnter: [
      say('narrator', 'The Lantern House smells of beeswax and rain. Maren is by the hearth, stirring something that has no recipe.'),
      say(CHARS.maren, 'You came. Good. The circle has been a little too quiet without you.'),
    ],
    hotspots: [
      hotspot('hs-altar', 'Moon Altar', poly([238, 232], [398, 232], [398, 302], [238, 302]), { x: 318, y: 326 }, {
        look: [say('narrator', 'A low altar draped in plum cloth. A candle, a small bowl of salt, and a moonstone waiting in the center.')],
        interact: [
          ifFlag('moonstone_taken', false, [
            say('narrator', 'You lift the moonstone. It is cool at first, then warm, as if it has decided to trust you.'),
            give(ITEMS.moonstone),
            setFlag('moonstone_taken'),
            completeObjective(QUEST, OBJ.moonstone),
            score(10),
          ], [say('narrator', 'The altar is quiet now. The candle still burns, steady as a heartbeat.')]),
        ],
        talk: [say('narrator', 'The altar keeps its counsel. The candle leans toward you, briefly.')],
      }),
      hotspot('hs-worktable', 'Worktable', poly([56, 236], [208, 236], [208, 304], [56, 304]), { x: 142, y: 328 }, {
        look: [say('narrator', 'A worktable cluttered with twine, seed packets, and a pair of small garden shears.')],
        interact: [
          ifFlag('shears_taken', false, [
            say('narrator', 'The shears are sharp and unexpectedly light. A tiny moon is stamped into the handle.'),
            give(ITEMS.shears),
            setFlag('shears_taken'),
            score(5),
          ], [say('narrator', 'Only twine and seed packets remain. The shears are safe in your inventory.')]),
        ],
      }),
      hotspot('hs-garden-door', 'Garden Door', poly([524, 152], [616, 152], [616, 304], [524, 304]), { x: 568, y: 328 }, {
        look: [say('narrator', 'The garden door is painted deep green. Moonlight leaks under it, though the moon is on the other side of the house.')],
        interact: [
          ifFlag('garden_open', true, [ ...door(ROOMS.garden, 86, 330) ], [
            say('narrator', 'The door will not open yet. Maren has not given you the garden’s welcome.'),
          ]),
        ],
        talk: [say('narrator', 'You knock. Something on the other side knocks back, very softly.')],
      }),
      hotspot('hs-window', 'Round Window', poly([258, 46], [374, 46], [374, 160], [258, 160]), { x: 316, y: 326 }, {
        look: [say('narrator', 'The moon hangs in the round window like a coin in a pocket. Stars move slowly behind it.')],
      }),
      hotspot('hs-hearth', 'Hearth', poly([430, 198], [514, 198], [514, 294], [430, 294]), { x: 472, y: 326 }, {
        look: [say('narrator', 'The fire is small and well behaved. A kettle hums above it, keeping its own counsel.')],
        interact: [say('narrator', 'The kettle is hot. The tea inside smells of lemon and something older.')],
      }),
    ],
  };

  const herb = (
    flag: string,
    objective: string,
    itemId: string,
    name: string,
    line: string,
  ): Action[] => [
    ifFlag(flag, false, [
      ifItem(ITEMS.shears, [
        say('narrator', line),
        give(itemId),
        setFlag(flag),
        completeObjective(QUEST, objective),
        score(5),
        ...checkAllHerbs,
      ], [say('narrator', `The ${name} is rooted deep. You will need the garden shears.`)]),
    ], [say('narrator', `You have already taken what the ${name} offered. Leave the rest to grow.`)]),
  ];

  const roomTwo: Room = {
    id: ROOMS.garden,
    name: 'Level 2 — The Moonlit Garden',
    description: 'A night garden of raised beds, fireflies and a cauldron that has been waiting for three gifts.',
    background: gardenBg,
    placeholder: '#10251f',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([20, 300], [620, 300], [620, 354], [20, 354])],
    walkBehind: [{ polygon: poly([280, 284], [360, 284], [360, 330], [280, 330]), baseline: 330 }],
    playerStart: { x: 86, y: 330 },
    onEnter: [say('narrator', 'The garden is awake. Fireflies drift between the beds, and the cauldron gives off a thin silver steam.')],
    hotspots: [
      hotspot('hs-rosemary', 'Rosemary Bed', poly([46, 244], [188, 244], [188, 306], [46, 306]), { x: 116, y: 326 }, {
        look: [say('narrator', 'Rosemary, tall and green. The scent sharpens the air around it.')],
        interact: herb('rosemary_taken', OBJ.rosemary, ITEMS.rosemary, 'rosemary', 'You cut one sprig of rosemary. It smells like remembering.'),
      }),
      hotspot('hs-lavender', 'Lavender Bed', poly([246, 244], [388, 244], [388, 306], [246, 306]), { x: 316, y: 326 }, {
        look: [say('narrator', 'Lavender, soft and purple. Bees sleep in the flower heads, untroubled by the dark.')],
        interact: herb('lavender_taken', OBJ.lavender, ITEMS.lavender, 'lavender', 'You cut one stem of lavender. The garden sighs, pleased.'),
      }),
      hotspot('hs-mugwort', 'Mugwort Bed', poly([446, 244], [588, 244], [588, 306], [446, 306]), { x: 516, y: 326 }, {
        look: [say('narrator', 'Mugwort grows along the back wall, silver-backed leaves turned toward the moon.')],
        interact: herb('mugwort_taken', OBJ.mugwort, ITEMS.mugwort, 'mugwort', 'You take one leaf of mugwort. It is cool and slightly rough, like a secret.'),
      }),
      hotspot('hs-cauldron', 'Moon Cauldron', poly([280, 284], [360, 284], [360, 330], [280, 330]), { x: 320, y: 340 }, {
        look: [say('narrator', 'The cauldron is old iron, brimming with water that reflects a moon not quite in the sky. It wants a finished blend, not loose handfuls.')],
        interact: [
          ifFlag('tea_brewed', true, [say('narrator', 'The tea is already brewed. The cup waits on the rim, warm to the touch.')], [
            ifItem(ITEMS.moonBlend, [
              choice('The moon blend is ready. Pour it into the cauldron?', [
                ['Pour the moon blend', brewMoonTeaActions],
                ['Not yet', [say('narrator', 'The cauldron waits. The finished blend stays cool in your hand.')]],
              ]),
            ], [
              ifFlag('herbs_gathered', true, [
                say('narrator', 'The cauldron is ready, but the herbs are still loose. Combine rosemary and lavender in your inventory, then add the mugwort to make a moon blend.'),
              ], [
                say('narrator', 'The water is clear and patient. It needs rosemary, lavender and mugwort. All three, and none taken by force.'),
              ]),
            ]),
          ]),
        ],
        talk: [say('narrator', 'The cauldron burbles. It sounds like a very old woman clearing her throat.')],
        use: {
          [ITEMS.moonBlend]: [
            ifFlag('tea_brewed', false, brewMoonTeaActions, [say('narrator', 'The tea is already brewed. The cup waits on the rim, warm to the touch.')]),
          ],
        },
      }),
      hotspot('hs-archive-door', 'Archive Door', poly([548, 154], [624, 154], [624, 304], [548, 304]), { x: 584, y: 330 }, {
        look: [say('narrator', 'A narrow stone arch leads into the archive. A faint smell of paper and cold ash drifts out.')],
        interact: [
          ifFlag('archive_open', true, [...door(ROOMS.archive, 82, 330, 'fade')], [
            ifFlag('tea_brewed', true, [
              act('advanceQuest', { questId: QUEST, stageId: 'stage-archive' }),
              ...door(ROOMS.archive, 82, 330, 'fade'),
            ], [
              ifItem(ITEMS.moonBlend, [
                say('narrator', 'The moon blend is finished, but it is not tea yet. Pour it into the cauldron first.'),
              ], [
                say('narrator', 'The archive door is sealed. The garden has not yet given its answer.'),
              ]),
            ]),
          ]),
        ],
      }),
      hotspot('hs-house-door', 'Lantern House', poly([0, 178], [44, 178], [44, 304], [0, 304]), { x: 40, y: 330 }, {
        look: [say('narrator', 'The door back to the Lantern House. Warm light spills beneath it.')],
        interact: door(ROOMS.lantern, 552, 328, 'fade'),
      }),
    ],
  };


  const roomThree: Room = {
    id: ROOMS.archive,
    name: 'Level 3 — The Ash Archive',
    description: 'A candlelit archive of names, recipes and pages rescued from fires that should have taken them.',
    background: archiveBg,
    placeholder: '#221b2b',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([22, 304], [618, 304], [618, 354], [22, 354])],
    walkBehind: [{ polygon: poly([208, 228], [432, 228], [432, 296], [208, 296]), baseline: 296 }],
    playerStart: { x: 82, y: 330 },
    onEnter: [
      say('narrator', 'The archive is colder than the garden. Ione looks up from a ledger, pen suspended.'),
      say('narrator', 'A black case file waits on the corner of her desk: THE HOLLOW MANOR — UNSOLVED.'),
    ],
    hotspots: [
      hotspot('hs-desk', 'Reading Desk', poly([208, 228], [432, 228], [432, 296], [208, 296]), { x: 320, y: 326 }, {
        look: [say('narrator', 'A reading desk under a green lamp. The ledger is open to a page titled: THE BOOK OF BECOMING — FRAGMENTS.')],
        interact: [say('narrator', 'The ledger lists names, dates, and one repeated phrase: “She rose anyway.”')],
      }),
      hotspot('hs-case-file', 'Sealed Case File', poly([348, 232], [424, 232], [424, 290], [348, 290]), { x: 362, y: 326 }, {
        look: [say('narrator', 'A black case file sits on the corner of the desk. The seal is broken, and the cover reads: THE HOLLOW MANOR — UNSOLVED.')],
        interact: [
          ifFlag('hollow_manor_solved', true, [
            say(CHARS.ione, 'You closed that one. The household still writes to thank me, which is more than most cases manage.'),
          ], [
            openActivity(ACTIVITY.mystery, [
              setFlag('hollow_manor_solved'),
              score(25),
              say(CHARS.ione, 'You found the shape of it. Not the crime — the truth underneath the crime. That is the difference between an answer and a reckoning.'),
              say('narrator', 'Ione writes one line in the ledger and closes the case file. The archive feels a little less crowded.'),
            ], [
              say(CHARS.ione, 'The manor keeps its secret. Read the cards again, and this time do not hurry the accusation.'),
            ], [
              say(CHARS.ione, 'The case will keep. It has kept this long.'),
            ]),
          ]),
        ],
      }),
      hotspot('hs-shelves', 'Archive Shelves', poly([0, 28], [204, 28], [204, 252], [0, 252]), { x: 110, y: 326 }, {
        look: [say('narrator', 'Shelves climb into the dark. Some books are chained; others are simply shy.')],
        interact: [say('narrator', 'One spine reads: ON THE CARE AND FEEDING OF A COVEN. Another: WHAT TO DO WHEN THE MOON SAYS NO.')],
      }),
      hotspot('hs-grotto-door', 'Grotto Door', poly([530, 150], [624, 150], [624, 304], [530, 304]), { x: 580, y: 330 }, {
        look: [say('narrator', 'A door of grey stone, veined with something that catches the candlelight like water.')],
        interact: [
          ifFlag('grotto_open', true, [...door(ROOMS.grotto, 82, 330, 'fade')], [
            say('narrator', 'The grotto door is shut. The ashen page is still missing from your hands.'),
          ]),
        ],
      }),
      hotspot('hs-garden-return', 'Garden Door', poly([0, 174], [42, 174], [42, 304], [0, 304]), { x: 38, y: 330 }, {
        look: [say('narrator', 'The door back to the garden. You can smell wet leaves through the keyhole.')],
        interact: door(ROOMS.garden, 584, 330, 'fade'),
      }),
    ],
  };

  const roomFour: Room = {
    id: ROOMS.grotto,
    name: 'Level 4 — The Crystal Grotto',
    description: 'A hollow of blue stone and singing crystals, where the moon’s phases are kept in the dark.',
    background: grottoBg,
    placeholder: '#0d2026',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([26, 304], [614, 304], [614, 354], [26, 354])],
    walkBehind: [{ polygon: poly([258, 242], [382, 242], [382, 320], [258, 320]), baseline: 320 }],
    playerStart: { x: 82, y: 330 },
    onEnter: [say('narrator', 'The grotto breathes. Crystals glow faintly, and the Keeper watches from beside the pool without blinking.')],
    hotspots: [
      hotspot('hs-crystal-altar', 'Crystal Altar', poly([258, 242], [382, 242], [382, 320], [258, 320]), { x: 320, y: 334 }, {
        look: [say('narrator', 'Four crystal points lean toward a fifth, unlit stone. The arrangement feels like a sentence with a missing word.')],
        interact: [
          ifFlag('crystals_aligned', true, [
            say('narrator', 'The crystals hold the old rhythm. The feather on the altar is warm.'),
          ], [
            openActivity(ACTIVITY.crystal, [
              say('narrator', 'The crystals flare, then settle into a slow, shared pulse.'),
              setFlag('crystals_aligned'),
              give(ITEMS.feather),
              completeObjective(QUEST, OBJ.crystals),
              journal(JOURNAL.grotto, 'complete'),
              score(20),
            ], [say(CHARS.keeper, 'The wheel does not turn backward. Begin again at the new moon.')], [
              say(CHARS.keeper, 'The crystals will wait. They are very good at waiting.'),
            ]),
          ]),
        ],
        talk: [say('narrator', 'You hum to the crystals. One of them hums back, a half-step lower.')],
      }),
      hotspot('hs-pool', 'Moon Pool', poly([48, 236], [188, 236], [188, 310], [48, 310]), { x: 118, y: 330 }, {
        look: [say('narrator', 'The pool reflects a sky you cannot see from here. The water is perfectly still.')],
        interact: [say('narrator', 'You touch the water. A circle spreads outward and does not stop at the edge.')],
      }),
      hotspot('hs-circle-door', 'Phoenix Door', poly([536, 148], [624, 148], [624, 304], [536, 304]), { x: 582, y: 330 }, {
        look: [say('narrator', 'A door of dark stone with a phoenix carved above it. Its wings are open, but its eyes are closed.')],
        interact: [
          ifFlag('circle_open', true, [...door(ROOMS.circle, 320, 330, 'fade')], [
            say('narrator', 'The phoenix door is sealed. The crystals must remember the moon first.'),
          ]),
        ],
      }),
      hotspot('hs-archive-return', 'Archive Door', poly([0, 170], [42, 170], [42, 304], [0, 304]), { x: 38, y: 330 }, {
        look: [say('narrator', 'The way back to the archive. The dark there is warmer than the dark here.')],
        interact: door(ROOMS.archive, 580, 330, 'fade'),
      }),
    ],
  };

  const roomFive: Room = {
    id: ROOMS.circle,
    name: 'Level 5 — The Phoenix Circle',
    description: 'A stone circle under an open sky, with a table of cards and a fire that has been waiting for you.',
    background: circleBg,
    placeholder: '#12101f',
    width: 640,
    height: 360,
    musicId: null,
    ambienceId: null,
    walkable: [poly([30, 300], [610, 300], [610, 354], [30, 354])],
    walkBehind: [{ polygon: poly([244, 252], [396, 252], [396, 316], [244, 316]), baseline: 316 }],
    playerStart: { x: 320, y: 330 },
    onEnter: [say('narrator', 'The circle is already open. Five stones, one fire, and a table laid with cards face down. Choose Use and click the tarot table when you are ready to enter the Veil.')],
    hotspots: [
      hotspot('hs-tarot', 'Tarot Table', poly([236, 220], [404, 220], [404, 320], [236, 320]), { x: 320, y: 334 }, {
        look: [say('narrator', 'A spread of cards waits on the table. The top card is warm, as if someone has just touched it. Choose Use and click the table to enter the Veil.')],
        interact: [
          ifFlag('tarot_complete', true, [
            say('narrator', 'The reading is complete. The cards rest in a neat row, and the fire burns a little brighter.'),
          ], [
            openActivity(ACTIVITY.tarot, [
              setFlag('tarot_complete'),
              completeObjective(QUEST, OBJ.tarot),
              journal(JOURNAL.circle, 'complete'),
              say('narrator', 'The last card falls into place. The circle does not close. It opens wider.'),
              say(CHARS.maren, 'You did not come here to become someone else, Rowan. You came to remember who you already are.'),
              say('narrator', 'Somewhere beyond the stones, the Sisterhood answers — not with applause, but with the sound of many hands setting down their work.'),
              score(50),
              win(
                'Sisterhood of the Rising Phoenix',
                'The Phoenix rises, and so do you. The circle is open, but unbroken. May you remember your fire, and may you always find your way home.',
              ),
            ], [say('narrator', 'The cards settle into a different pattern. The reading is not finished.')], [
              say('narrator', 'The cards wait. The fire keeps you warm.'),
            ]),
          ]),
        ],
        talk: [say('narrator', 'You ask the cards a question. They do not answer. They are waiting for you to choose.')],
      }),
      hotspot('hs-grotto-return', 'Grotto Door', poly([0, 170], [42, 170], [42, 304], [0, 304]), { x: 38, y: 330 }, {
        look: [say('narrator', 'The way back to the grotto. The crystals’ light is only a memory from here.')],
        interact: door(ROOMS.grotto, 582, 330, 'fade'),
      }),
    ],
  };

  const journalEntries: JournalEntry[] = [
    {
      id: JOURNAL.lantern,
      title: 'A place in the circle',
      text: 'Maren has welcomed me to the Lantern House. I am not sure I belong here yet, but the kettle is on and no one is asking me to be finished.',
      objective: true,
      initial: true,
    },
    {
      id: JOURNAL.garden,
      title: 'The garden’s three gifts',
      text: 'Rosemary for remembering, lavender for boundaries, mugwort for the moon-road. Combine them in my inventory, then use the finished moon blend on the cauldron.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.archive,
      title: 'The ashen page',
      text: 'Ione keeps a page from the Book of Becoming. Moon tea may persuade her to share it. Every generation writes one line and burns the rest.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.grotto,
      title: 'The grotto’s memory',
      text: 'The crystals have forgotten the moon’s order. New moon, waxing, full, waning. Put the wheel back in its turning.',
      objective: true,
      initial: false,
    },
    {
      id: JOURNAL.circle,
      title: 'The Veil',
      text: 'The final table is laid. The Veil has opened across four realms, and the Shadow Guardian waits at the heart of it. The cards remember what I am still learning to say.',
      objective: false,
      initial: false,
    },
  ];

  const quest: QuestDefinition = {
    id: QUEST,
    title: 'Sisterhood of the Rising Phoenix',
    description: 'Five lessons in the Craft, one circle, and the long work of becoming yourself.',
    initial: 'active',
    repeatable: false,
    stages: [
      {
        id: 'stage-lantern',
        title: 'Level 1 — The Lantern House',
        text: 'Speak with Maren, take the moonstone from the altar, and find the garden shears.',
        journalEntryId: JOURNAL.lantern,
        objectives: [
          { id: OBJ.speak, text: 'Speak with Maren about where to begin', optional: false, hint: 'Talk to Maren by the hearth. Ask her where to begin.' },
          { id: OBJ.moonstone, text: 'Take the moonstone from the altar', optional: false, hint: 'Use the Moon Altar in the Lantern House and take the moonstone.' },
        ],
        onEnter: [],
        onComplete: [],
      },
      {
        id: 'stage-garden',
        title: 'Level 2 — The Moonlit Garden',
        text: 'Gather rosemary, lavender and mugwort with the garden shears. Combine them in your inventory, then brew moon tea in the cauldron.',
        journalEntryId: JOURNAL.garden,
        objectives: [
          { id: OBJ.rosemary, text: 'Cut a sprig of rosemary', optional: false, hint: 'Take the garden shears from the worktable, then cut rosemary from its bed.' },
          { id: OBJ.lavender, text: 'Cut a stem of lavender', optional: false, hint: 'Cut lavender from the middle garden bed with the shears.' },
          { id: OBJ.mugwort, text: 'Take a leaf of mugwort', optional: false, hint: 'Take one mugwort leaf from the bed along the back wall.' },
          { id: OBJ.brew, text: 'Combine the three herbs and brew moon tea in the cauldron', optional: false, hint: 'In your inventory, combine rosemary with lavender, then the herb bundle with mugwort. Click the cauldron and choose “Pour the moon blend”.' },
        ],
        onEnter: [
          setFlag('garden_open'),
          say('narrator', 'The garden door swings open on its own. Somewhere inside, Briar laughs at a joke the plants have told.'),
        ],
        onComplete: [],
      },
      {
        id: 'stage-archive',
        title: 'Level 3 — The Ash Archive',
        text: 'Bring the moon tea to Ione and recover the ashen page from the Book of Becoming.',
        journalEntryId: JOURNAL.archive,
        objectives: [{ id: OBJ.page, text: 'Give Ione the moon tea and recover the ashen page', optional: false, hint: 'Select Moon Tea in your inventory and use it on Ione, then recover the ashen page.' }],
        onEnter: [
          setFlag('archive_open'),
          say('narrator', 'The archive door clicks open. The smell of old paper rolls out like a welcome.'),
        ],
        onComplete: [],
      },
      {
        id: 'stage-grotto',
        title: 'Level 4 — The Crystal Grotto',
        text: 'Align the crystals to the moon’s phases and receive the phoenix feather.',
        journalEntryId: JOURNAL.grotto,
        objectives: [{ id: OBJ.crystals, text: 'Restore the crystals to the moon’s old order', optional: false, hint: 'Use the Crystal Altar and set the phases to new, waxing, full, waning.' }],
        onEnter: [
          setFlag('grotto_open'),
          say('narrator', 'The grotto door opens with a sound like a held breath released.'),
        ],
        onComplete: [],
      },
      {
        id: 'stage-circle',
        title: 'Level 5 — The Phoenix Circle',
        text: 'Enter the Veil at the Phoenix table. Restore the four realms and face the Shadow Guardian.',
        journalEntryId: JOURNAL.circle,
        objectives: [{ id: OBJ.tarot, text: 'Restore the Veil and face the Shadow Guardian', optional: false, hint: 'Click the Tarot Table, enter the Veil and face the Shadow Guardian.' }],
        onEnter: [
          setFlag('circle_open'),
          say('narrator', 'The phoenix door opens onto a circle of standing stones. The cards are already waiting, and the Veil is already thin.'),
          journal(JOURNAL.circle),
        ],
        onComplete: [],
      },
    ],
    rewards: [score(25)],
  };

  return {
    version: 1,
    artVersion: 2,
    name: 'Sisterhood of the Rising Phoenix',
    author: 'A Quest Forge original',
    resolution: { width: 640, height: 360 },
    startRoomId: ROOMS.lantern,
    showScore: true,
    walkSpeed: 112,
    titleScreen: {
      subtitle: 'A five-chapter tale of the Craft, courage and becoming',
      background: circleBg,
      musicId: null,
      showAuthor: true,
    },
    audio: [],
    cursors: {},
    depthScale: { enabled: true, min: 0.82, max: 1.06 },
    combinations: [
      {
        id: 'combo-herb-bundle',
        itemA: ITEMS.rosemary,
        itemB: ITEMS.lavender,
        resultItemId: ITEMS.herbBundle,
        removeA: true,
        removeB: true,
        actions: [
          say('narrator', 'You bind the rosemary and lavender together with a length of garden twine.'),
          score(5),
        ],
      },
      {
        id: 'combo-moon-blend',
        itemA: ITEMS.herbBundle,
        itemB: ITEMS.mugwort,
        resultItemId: ITEMS.moonBlend,
        removeA: true,
        removeB: true,
        actions: [
          say('narrator', 'You fold the mugwort into the bundle and crush the leaves together. The moon blend is ready for the cauldron.'),
          score(5),
        ],
      },
    ],
    textSpeed: 32,
    autoAdvance: false,
    reducedMotion: false,
    footstepSoundId: null,
    variables: [{ name: 'courage', type: 'number', initial: 0 }],
    journal: journalEntries,
    activities: [crystalActivity, tarotActivity, mysteryActivity],
    quests: [quest],
    rooms: [roomOne, roomTwo, roomThree, roomFour, roomFive],
    characters: [rowan, maren, briar, ione, keeper],
    items,
  };
}
