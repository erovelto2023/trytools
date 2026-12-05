export type Vec = { x: number; y: number };
export type Dir = 'down' | 'left' | 'right' | 'up';
export type Mode = 'look' | 'interact' | 'talk' | 'use';
export type AudioKind = 'music' | 'sound' | 'voice';
export type CursorKind = 'walk' | 'look' | 'interact' | 'talk' | 'use';
export type VariableType = 'boolean' | 'number' | 'text';
export type ComparisonOperator = 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains';
export type Discipline = 'alchemy' | 'elemental' | 'enchantment' | 'divination' | 'spiritcraft';

export interface VariableDefinition {
  name: string;
  type: VariableType;
  initial: string | number | boolean;
}

export interface JournalEntry {
  id: string;
  title: string;
  text: string;
  objective: boolean;
  initial: boolean;
}

export type ActivityKind = 'puzzle' | 'quiz' | 'shop' | 'crafting' | 'cards' | 'board' | 'deduction' | 'custom';
export type ActivityMode = 'modal' | 'fullscreen';
export type ActivityWidgetType = 'text' | 'number' | 'choice' | 'sequence' | 'grid';

export interface ActivityWidget {
  id: string;
  type: ActivityWidgetType;
  label: string;
  placeholder?: string;
  options?: string[];
  rows?: number;
  cols?: number;
  cells?: string[];
  min?: number;
  max?: number;
  step?: number;
}

export type ActivityCheck =
  | { type: 'equals'; widgetId: string; value: string }
  | { type: 'sequence'; widgetId: string; value: string[] }
  | { type: 'grid'; widgetId: string; value: number[] };

export type CardAbility = 'strike' | 'mend' | 'ward' | 'insight' | 'wild';

export interface ActivityCard {
  id: string;
  label: string;
  suit: string;
  value: number;
  art?: string;
  color?: string;
  ability?: CardAbility;
  power?: number;
  cost?: number;
  reversedPower?: number;
  text?: string;
}

export interface ActivityCardRule {
  id: string;
  name: string;
  description: string;
  cards: string[];
  points: number;
}

export type CardGameMode = 'sets' | 'adventure' | 'mystery';

export interface MysteryCategory {
  id: string;
  label: string;
  cards: string[];
}

export type MysteryAbilityEffect = 'reveal' | 'eliminate' | 'extra-turn';

export interface MysteryAbility {
  id: string;
  label: string;
  description: string;
  effect: MysteryAbilityEffect;
}

export interface ActivityMystery {
  categories: MysteryCategory[];
  maxTurns: number;
  abilities: MysteryAbility[];
}

export interface ActivityEncounter {
  id: string;
  name: string;
  realm: string;
  description: string;
  suit: string;
  difficulty: number;
  damage: number;
  shadow: number;
  reward: string;
}

export interface ActivityCardGame {
  cards: ActivityCard[];
  deck: string[];
  startingHand: string[];
  handSize: number;
  rules: ActivityCardRule[];
  targetScore: number;
  maxTurns: number;
  shuffle: boolean;
  mode?: CardGameMode;
  startingHealth?: number;
  startingEnergy?: number;
  shadowLimit?: number;
  reverseChance?: number;
  encounters?: ActivityEncounter[];
  mystery?: ActivityMystery;
}

export interface ActivityDefinition {
  id: string;
  name: string;
  kind: ActivityKind;
  mode: ActivityMode;
  title: string;
  instructions: string;
  widgets: ActivityWidget[];
  checks: ActivityCheck[];
  matchMode: 'all' | 'any';
  attempts: number;
  allowRetry: boolean;
  successText: string;
  failureText: string;
  cardGame?: ActivityCardGame;
}

export type QuestState = 'hidden' | 'active' | 'complete' | 'failed';
export type QuestInitialState = 'hidden' | 'active' | 'complete';

export interface QuestObjective {
  id: string;
  text: string;
  optional: boolean;
  hint?: string;
}

export interface QuestStage {
  id: string;
  title: string;
  text: string;
  journalEntryId: string | null;
  objectives: QuestObjective[];
  onEnter: Action[];
  onComplete: Action[];
}

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  initial: QuestInitialState;
  repeatable: boolean;
  stages: QuestStage[];
  rewards: Action[];
}

export interface AudioClip {
  id: string;
  name: string;
  data: string;
  kind: AudioKind;
}

export interface TitleScreen {
  subtitle: string;
  background: string | null;
  musicId: string | null;
  showAuthor: boolean;
}

export interface DepthScale {
  enabled: boolean;
  min: number;
  max: number;
}

export interface CharacterAnimation {
  id: string;
  name: string;
  frames: string[];
  fps: number;
  loop: boolean;
}

export interface ChoiceOption {
  id: string;
  text: string;
  actions: Action[];
}

export interface InventoryCombination {
  id: string;
  itemA: string;
  itemB: string;
  resultItemId: string | null;
  removeA: boolean;
  removeB: boolean;
  actions: Action[];
}

export interface AssetRecord {
  id: string;
  name: string;
  kind: 'image';
  data: string;
}

export interface ScriptGroup {
  id: string;
  name: string;
  actions: Action[];
}

export type Action =
  | { id: string; type: 'say'; speaker: string; text: string }
  | { id: string; type: 'giveItem'; itemId: string }
  | { id: string; type: 'removeItem'; itemId: string }
  | { id: string; type: 'setFlag'; flag: string; value: boolean }
  | { id: string; type: 'setVariable'; variable: string; value: string | number | boolean }
  | { id: string; type: 'addVariable'; variable: string; amount: number }
  | { id: string; type: 'ifFlag'; flag: string; value: boolean; then: Action[]; otherwise: Action[] }
  | { id: string; type: 'ifVariable'; variable: string; operator: ComparisonOperator; value: string; then: Action[]; otherwise: Action[] }
  | { id: string; type: 'ifItem'; itemId: string; then: Action[]; otherwise: Action[] }
  | { id: string; type: 'goToRoom'; roomId: string; x: number | null; y: number | null }
  | { id: string; type: 'addScore'; amount: number }
  | { id: string; type: 'wait'; ms: number }
  | { id: string; type: 'playSound'; soundId: string; volume: number }
  | { id: string; type: 'playMusic'; musicId: string; fadeMs: number }
  | { id: string; type: 'stopMusic'; fadeMs: number }
  | { id: string; type: 'moveCharacter'; characterId: string; x: number; y: number }
  | { id: string; type: 'faceDirection'; characterId: string; direction: Dir }
  | { id: string; type: 'animate'; characterId: string; animationId: string; wait: boolean }
  | { id: string; type: 'transition'; style: 'fade' | 'wipe'; ms: number }
  | { id: string; type: 'shake'; intensity: number; ms: number }
  | { id: string; type: 'choice'; prompt: string; options: ChoiceOption[] }
  | { id: string; type: 'runScript'; scriptId: string }
  | { id: string; type: 'journal'; entryId: string; mode: 'add' | 'complete' }
  | { id: string; type: 'openActivity'; activityId: string; onSuccess: Action[]; onFailure: Action[]; onCancel: Action[] }
  | { id: string; type: 'setQuest'; questId: string; state: QuestState }
  | { id: string; type: 'advanceQuest'; questId: string; stageId: string }
  | { id: string; type: 'completeObjective'; questId: string; objectiveId: string }
  | { id: string; type: 'win'; title: string; text: string };

export interface InteractionSet {
  look: Action[];
  interact: Action[];
  talk: Action[];
  use: Record<string, Action[]>;
}

export type ConditionType =
  | 'none'
  | 'flag'
  | 'noFlag'
  | 'hasItem'
  | 'noItem'
  | 'variable'
  | 'questActive'
  | 'questComplete'
  | 'questStage'
  | 'questObjective'
  | 'activitySolved';
export interface Condition {
  type: ConditionType;
  key: string;
  operator?: ComparisonOperator;
  value?: string;
}

export interface DialogTopic {
  id: string;
  option: string;
  condition: Condition;
  once: boolean;
  actions: Action[];
}

export interface Hotspot {
  id: string;
  name: string;
  polygon: Vec[];
  walkTo: Vec;
  interactions: InteractionSet;
}

export interface WalkBehind {
  polygon: Vec[];
  baseline: number;
}

export interface Room {
  id: string;
  name: string;
  description: string;
  background: string | null;
  placeholder: string;
  width?: number;
  height?: number;
  musicId?: string | null;
  ambienceId?: string | null;
  walkable: Vec[][];
  walkBehind: WalkBehind[];
  hotspots: Hotspot[];
  onEnter?: Action[];
  playerStart: Vec;
}

export interface DirectionSprites {
  idle: string | null;
  walk: string[];
}

export type CharacterSprites = Record<Dir, DirectionSprites>;

export interface Character {
  id: string;
  name: string;
  shirtColor: string;
  skinColor: string;
  hairColor: string;
  height: number;
  isPlayer: boolean;
  startRoomId: string | null;
  startPos: Vec;
  facing: Dir;
  speechColor: string;
  sprites: CharacterSprites;
  animationFps: number;
  portrait?: string | null;
  animations?: CharacterAnimation[];
  talkAnimationId?: string | null;
  wander?: boolean;
  wanderRadius?: number;
  spriteOffsetX?: number;
  spriteOffsetY?: number;
  spriteSheet: string | null;
  frameWidth: number;
  frameHeight: number;
  interactions: InteractionSet;
  dialog: DialogTopic[];
}

export interface Item {
  id: string;
  name: string;
  description: string;
  lookText: string;
  icon: string | null;
  color: string;
  startInInventory: boolean;
  spell?: boolean;
  discipline?: Discipline;
}

export interface Project {
  version: 1;
  artVersion?: number;
  name: string;
  author: string;
  resolution: { width: number; height: number };
  startRoomId: string;
  showScore: boolean;
  walkSpeed: number;
  titleScreen?: TitleScreen;
  audio?: AudioClip[];
  cursors?: Partial<Record<CursorKind, string | null>>;
  depthScale?: DepthScale;
  combinations?: InventoryCombination[];
  textSpeed?: number;
  autoAdvance?: boolean;
  reducedMotion?: boolean;
  footstepSoundId?: string | null;
  assets?: AssetRecord[];
  scripts?: ScriptGroup[];
  variables?: VariableDefinition[];
  journal?: JournalEntry[];
  activities?: ActivityDefinition[];
  quests?: QuestDefinition[];
  rooms: Room[];
  characters: Character[];
  items: Item[];
}

export type Selection =
  | { kind: 'project' }
  | { kind: 'room'; roomId: string }
  | { kind: 'hotspot'; roomId: string; hotspotId: string }
  | { kind: 'character'; characterId: string }
  | { kind: 'item'; itemId: string }
  | { kind: 'dialog'; characterId: string };

export type RoomTool = 'select' | 'walkable' | 'hotspot' | 'walkbehind' | 'start';
