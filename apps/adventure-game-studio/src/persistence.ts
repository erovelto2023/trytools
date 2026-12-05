import type {
  ActivityCard,
  ActivityCardGame,
  ActivityCardRule,
  ActivityCheck,
  ActivityDefinition,
  ActivityEncounter,
  ActivityKind,
  ActivityMystery,
  ActivityWidget,
  AudioClip,
  CardAbility,
  InventoryCombination,
  JournalEntry,
  Project,
  QuestDefinition,
  MysteryAbilityEffect,
  VariableDefinition,
} from './types';
import { normalizeCharacterSprites } from './lib/sprites';
import { compactProjectAssets } from './lib/assetRegistry';
import { defaultCursors, defaultDepthScale, defaultTitleScreen } from './lib/projectDefaults';
import { createSisterhoodProject } from './sisterhood';
import { migrateWitchsPathProject } from './witchsPath';

const DB_NAME = 'questforge';
const STORE = 'projects';
const KEY = 'current';
const LS_KEY = 'questforge.project.v1';

export function normalizeProject(project: Project): Project {
  if (!project || !Array.isArray(project.rooms)) return project;
  const defaultWidth = Number(project.resolution?.width) || 640;
  const defaultHeight = Number(project.resolution?.height) || 360;
  for (const room of project.rooms) {
    if (!room) continue;
    room.width = Math.max(160, Math.min(4096, Number(room.width) || defaultWidth));
    room.height = Math.max(120, Math.min(2160, Number(room.height) || defaultHeight));
    room.musicId = typeof room.musicId === 'string' && room.musicId ? room.musicId : null;
    room.ambienceId = typeof room.ambienceId === 'string' && room.ambienceId ? room.ambienceId : null;
    const masks = Array.isArray(room.walkBehind) ? room.walkBehind : [];
    room.walkBehind = masks
      .filter((mask) => mask && Array.isArray(mask.polygon) && mask.polygon.length >= 3)
      .map((mask) => ({
        polygon: mask.polygon,
        baseline: Number.isFinite(mask.baseline)
          ? mask.baseline
          : Math.max(...mask.polygon.map((point) => point.y)),
      }));
    room.onEnter = Array.isArray(room.onEnter) ? room.onEnter : [];
  }
  if (Array.isArray(project.characters)) {
    for (const character of project.characters) {
      if (!character) continue;
      character.sprites = normalizeCharacterSprites(character.sprites);
      character.animationFps = Number.isFinite(character.animationFps)
        ? Math.max(1, Math.min(24, character.animationFps))
        : 8;
      character.portrait = typeof character.portrait === 'string' && character.portrait ? character.portrait : null;
      character.animations = Array.isArray(character.animations)
        ? character.animations
            .filter((animation) => animation && typeof animation.name === 'string')
            .map((animation) => ({
              id: animation.id || `anim-${Math.random().toString(36).slice(2, 8)}`,
              name: animation.name || 'Animation',
              frames: Array.isArray(animation.frames)
                ? animation.frames.filter((frame): frame is string => typeof frame === 'string' && !!frame)
                : [],
              fps: Math.max(1, Math.min(30, Number(animation.fps) || 8)),
              loop: animation.loop !== false,
            }))
        : [];
      character.talkAnimationId =
        typeof character.talkAnimationId === 'string' && character.talkAnimationId
          ? character.talkAnimationId
          : null;
      character.wander = !!character.wander;
      character.wanderRadius = Math.max(0, Math.min(400, Number(character.wanderRadius) || 60));
      character.spriteOffsetX = Math.max(-200, Math.min(200, Number(character.spriteOffsetX) || 0));
      character.spriteOffsetY = Math.max(-200, Math.min(200, Number(character.spriteOffsetY) || 0));
    }
  }
  project.titleScreen = { ...defaultTitleScreen(), ...(project.titleScreen ?? {}) };
  project.audio = Array.isArray(project.audio)
    ? project.audio.filter(
        (clip): clip is AudioClip =>
          !!clip && typeof clip.id === 'string' && typeof clip.data === 'string' && clip.data.length > 0,
      )
    : [];
  project.cursors = { ...defaultCursors(), ...(project.cursors ?? {}) };
  project.depthScale = { ...defaultDepthScale(), ...(project.depthScale ?? {}) };
  project.combinations = Array.isArray(project.combinations)
    ? project.combinations.filter(
        (combination): combination is InventoryCombination =>
          !!combination && typeof combination.itemA === 'string' && typeof combination.itemB === 'string',
      )
    : [];
  project.scripts = Array.isArray(project.scripts)
    ? project.scripts.filter(
        (script) => !!script && typeof script.id === 'string' && typeof script.name === 'string',
      )
    : [];
  const seenVariables = new Set<string>();
  project.variables = Array.isArray(project.variables)
    ? project.variables
        .filter(
          (variable): variable is VariableDefinition =>
            !!variable && typeof variable.name === 'string' && variable.name.trim().length > 0,
        )
        .filter((variable) => {
          const name = variable.name.trim();
          if (seenVariables.has(name)) return false;
          seenVariables.add(name);
          return true;
        })
        .map((variable) => {
          const type =
            variable.type === 'boolean' || variable.type === 'number' || variable.type === 'text'
              ? variable.type
              : 'text';
          return {
            name: variable.name.trim(),
            type,
            initial:
              type === 'boolean'
                ? !!variable.initial
                : type === 'number'
                  ? Number(variable.initial) || 0
                  : String(variable.initial ?? ''),
          };
        })
    : [];
  const seenJournal = new Set<string>();
  project.journal = Array.isArray(project.journal)
    ? project.journal
        .filter(
          (entry): entry is JournalEntry =>
            !!entry && typeof entry.id === 'string' && typeof entry.title === 'string',
        )
        .filter((entry) => {
          if (seenJournal.has(entry.id)) return false;
          seenJournal.add(entry.id);
          return true;
        })
        .map((entry) => ({
          id: entry.id,
          title: entry.title || 'Journal entry',
          text: String(entry.text ?? ''),
          objective: entry.objective !== false,
          initial: !!entry.initial,
        }))
    : [];
  const activityKinds: ActivityKind[] = ['puzzle', 'quiz', 'shop', 'crafting', 'cards', 'board', 'deduction', 'custom'];
  const seenActivities = new Set<string>();
  project.activities = Array.isArray(project.activities)
    ? project.activities
        .filter((activity): activity is ActivityDefinition =>
          !!activity && typeof activity.id === 'string' && typeof activity.name === 'string',
        )
        .filter((activity) => {
          if (seenActivities.has(activity.id)) return false;
          seenActivities.add(activity.id);
          return true;
        })
        .map((activity) => {
          const widgets: ActivityWidget[] = Array.isArray(activity.widgets)
            ? activity.widgets
                .filter((widget) => !!widget && typeof widget.id === 'string')
                .map((widget) => ({
                  id: widget.id,
                  type: ['text', 'number', 'choice', 'sequence', 'grid'].includes(widget.type)
                    ? widget.type
                    : 'text',
                  label: String(widget.label ?? 'Input'),
                  placeholder: String(widget.placeholder ?? ''),
                  options: Array.isArray(widget.options)
                    ? widget.options.map((option) => String(option)).filter(Boolean)
                    : [],
                  rows: Math.max(1, Math.min(20, Number(widget.rows) || 1)),
                  cols: Math.max(1, Math.min(20, Number(widget.cols) || 1)),
                  cells: Array.isArray(widget.cells)
                    ? widget.cells.map((cell) => String(cell)).filter(Boolean)
                    : [],
                  min: Number.isFinite(widget.min) ? Number(widget.min) : undefined,
                  max: Number.isFinite(widget.max) ? Number(widget.max) : undefined,
                  step: Number.isFinite(widget.step) ? Number(widget.step) : undefined,
                }))
            : [];
          const widgetIds = new Set(widgets.map((widget) => widget.id));
          const checks: ActivityCheck[] = Array.isArray(activity.checks)
            ? activity.checks
                .filter((check) => !!check && typeof check.widgetId === 'string' && widgetIds.has(check.widgetId))
                .map((check) => {
                  if (check.type === 'sequence') {
                    return {
                      type: 'sequence' as const,
                      widgetId: check.widgetId,
                      value: Array.isArray(check.value) ? check.value.map((value) => String(value)) : [],
                    };
                  }
                  if (check.type === 'grid') {
                    return {
                      type: 'grid' as const,
                      widgetId: check.widgetId,
                      value: Array.isArray(check.value)
                        ? check.value.map((value) => Number(value)).filter((value) => Number.isFinite(value))
                        : [],
                    };
                  }
                  return { type: 'equals' as const, widgetId: check.widgetId, value: String(check.value ?? '') };
                })
            : [];
          const cardGame: ActivityCardGame | undefined = activity.cardGame
            ? (() => {
                const seenCards = new Set<string>();
                const cards: ActivityCard[] = Array.isArray(activity.cardGame?.cards)
                  ? activity.cardGame.cards
                      .filter((card) => !!card && typeof card.id === 'string' && typeof card.label === 'string')
                      .filter((card) => {
                        if (seenCards.has(card.label)) return false;
                        seenCards.add(card.label);
                        return true;
                      })
                      .map((card) => ({
                        id: card.id,
                        label: card.label,
                        suit: String(card.suit ?? ''),
                        value: Number.isFinite(card.value) ? Number(card.value) : 0,
                        art: typeof card.art === 'string' && card.art ? card.art : undefined,
                        color: String(card.color ?? ''),
                        ability: (['strike', 'mend', 'ward', 'insight', 'wild'] as const).includes(card.ability as CardAbility)
                          ? (card.ability as CardAbility)
                          : undefined,
                        power: Math.max(1, Math.min(999, Number(card.power) || Number(card.value) || 1)),
                        cost: Math.max(0, Math.min(9, Number(card.cost ?? 1) || 0)),
                        reversedPower: Math.max(1, Math.min(999, Number(card.reversedPower) || Math.max(1, (Number(card.power) || Number(card.value) || 1) - 2))),
                        text: String(card.text ?? ''),
                      }))
                  : [];
                const rules: ActivityCardRule[] = Array.isArray(activity.cardGame?.rules)
                  ? activity.cardGame.rules
                      .filter((rule) => !!rule && typeof rule.id === 'string' && typeof rule.name === 'string')
                      .map((rule) => ({
                        id: rule.id,
                        name: rule.name || 'Card rule',
                        description: String(rule.description ?? ''),
                        cards: Array.isArray(rule.cards)
                          ? rule.cards.map((label) => String(label)).filter(Boolean)
                          : [],
                        points: Math.max(0, Number(rule.points) || 0),
                      }))
                  : [];
                const encounters: ActivityEncounter[] = Array.isArray(activity.cardGame?.encounters)
                  ? activity.cardGame.encounters
                      .filter((encounter) => !!encounter && typeof encounter.id === 'string')
                      .map((encounter, index) => ({
                        id: encounter.id,
                        name: String(encounter.name ?? `Encounter ${index + 1}`),
                        realm: String(encounter.realm ?? 'The Veil'),
                        description: String(encounter.description ?? ''),
                        suit: String(encounter.suit ?? 'Any'),
                        difficulty: Math.max(1, Math.min(999, Number(encounter.difficulty) || 10)),
                        damage: Math.max(0, Math.min(99, Number(encounter.damage) || 0)),
                        shadow: Math.max(0, Math.min(99, Number(encounter.shadow) || 0)),
                        reward: String(encounter.reward ?? ''),
                      }))
                  : [];
                const mystery: ActivityMystery | undefined = activity.cardGame?.mystery
                  ? {
                      maxTurns: Math.max(1, Math.min(99, Number(activity.cardGame.mystery.maxTurns) || 8)),
                      categories: (Array.isArray(activity.cardGame.mystery.categories) ? activity.cardGame.mystery.categories : [])
                        .filter((category) => !!category && typeof category.id === 'string')
                        .map((category, index) => ({
                          id: category.id,
                          label: String(category.label ?? `Category ${index + 1}`),
                          cards: Array.isArray(category.cards)
                            ? Array.from(new Set(category.cards.map((card) => String(card).trim()).filter(Boolean)))
                            : [],
                        })),
                      abilities: (Array.isArray(activity.cardGame.mystery.abilities) ? activity.cardGame.mystery.abilities : [])
                        .filter((ability) => !!ability && typeof ability.id === 'string')
                        .map((ability, index) => ({
                          id: ability.id,
                          label: String(ability.label ?? `Ability ${index + 1}`),
                          description: String(ability.description ?? ''),
                          effect: (['reveal', 'eliminate', 'extra-turn'] as const).includes(ability.effect as MysteryAbilityEffect)
                            ? (ability.effect as MysteryAbilityEffect)
                            : 'reveal',
                        })),
                    }
                  : undefined;
                return {
                  cards,
                  deck: Array.isArray(activity.cardGame?.deck)
                    ? activity.cardGame.deck.map((label) => String(label)).filter(Boolean)
                    : [],
                  startingHand: Array.isArray(activity.cardGame?.startingHand)
                    ? activity.cardGame.startingHand.map((label) => String(label)).filter(Boolean)
                    : [],
                  handSize: Math.max(1, Math.min(20, Number(activity.cardGame?.handSize) || 5)),
                  rules,
                  targetScore: Math.max(1, Math.min(9999, Number(activity.cardGame?.targetScore) || 10)),
                  maxTurns: Math.max(0, Math.min(999, Number(activity.cardGame?.maxTurns) || 0)),
                  shuffle: activity.cardGame?.shuffle !== false,
                  mode:
                    activity.cardGame?.mode === 'adventure'
                      ? 'adventure'
                      : activity.cardGame?.mode === 'mystery'
                        ? 'mystery'
                        : 'sets',
                  startingHealth: Math.max(1, Math.min(999, Number(activity.cardGame?.startingHealth) || 20)),
                  startingEnergy: Math.max(1, Math.min(20, Number(activity.cardGame?.startingEnergy) || 3)),
                  shadowLimit: Math.max(1, Math.min(99, Number(activity.cardGame?.shadowLimit) || 10)),
                  reverseChance: Math.max(0, Math.min(100, Number(activity.cardGame?.reverseChance) || 0)),
                  encounters,
                  mystery,
                };
              })()
            : undefined;
          return {
            id: activity.id,
            name: activity.name || 'Activity',
            kind: activityKinds.includes(activity.kind) ? activity.kind : 'puzzle',
            mode: activity.mode === 'fullscreen' ? 'fullscreen' : 'modal',
            title: String(activity.title ?? activity.name ?? 'Activity'),
            instructions: String(activity.instructions ?? ''),
            widgets,
            checks,
            matchMode: activity.matchMode === 'any' ? 'any' : 'all',
            attempts: Math.max(0, Math.min(999, Number(activity.attempts) || 0)),
            allowRetry: activity.allowRetry !== false,
            successText: String(activity.successText ?? 'Solved.'),
            failureText: String(activity.failureText ?? 'That did not work.'),
            cardGame,
          };
        })
    : [];

  const seenQuests = new Set<string>();
  project.quests = Array.isArray(project.quests)
    ? project.quests
        .filter((quest): quest is QuestDefinition =>
          !!quest && typeof quest.id === 'string' && typeof quest.title === 'string',
        )
        .filter((quest) => {
          if (seenQuests.has(quest.id)) return false;
          seenQuests.add(quest.id);
          return true;
        })
        .map((quest) => {
          const seenStages = new Set<string>();
          return {
            id: quest.id,
            title: quest.title || 'Quest',
            description: String(quest.description ?? ''),
            initial: quest.initial === 'active' || quest.initial === 'complete' ? quest.initial : 'hidden',
            repeatable: !!quest.repeatable,
            stages: Array.isArray(quest.stages)
              ? quest.stages
                  .filter((stage) => !!stage && typeof stage.id === 'string')
                  .filter((stage) => {
                    if (seenStages.has(stage.id)) return false;
                    seenStages.add(stage.id);
                    return true;
                  })
                  .map((stage) => ({
                    id: stage.id,
                    title: String(stage.title ?? 'Stage'),
                    text: String(stage.text ?? ''),
                    journalEntryId:
                      typeof stage.journalEntryId === 'string' && stage.journalEntryId
                        ? stage.journalEntryId
                        : null,
                    objectives: Array.isArray(stage.objectives)
                      ? stage.objectives
                          .filter((objective) => !!objective && typeof objective.id === 'string')
                          .map((objective) => ({
                            id: objective.id,
                            text: String(objective.text ?? ''),
                            optional: !!objective.optional,
                            hint: String(objective.hint ?? ''),
                          }))
                      : [],
                    onEnter: Array.isArray(stage.onEnter) ? stage.onEnter : [],
                    onComplete: Array.isArray(stage.onComplete) ? stage.onComplete : [],
                  }))
              : [],
            rewards: Array.isArray(quest.rewards) ? quest.rewards : [],
          };
        })
    : [];

  project.assets = Array.isArray(project.assets) ? project.assets : [];
  project.textSpeed = Math.max(0, Math.min(120, Number(project.textSpeed) || 30));
  project.autoAdvance = !!project.autoAdvance;
  project.reducedMotion = !!project.reducedMotion;
  project.footstepSoundId =
    typeof project.footstepSoundId === 'string' && project.footstepSoundId ? project.footstepSoundId : null;
  compactProjectAssets(project);
  if (project.name === 'Sisterhood of the Rising Phoenix' && project.artVersion !== 2) {
    try {
      const source = createSisterhoodProject();
      const rooms = new Map(source.rooms.map((room) => [room.id, room]));
      for (const room of project.rooms) {
        const fresh = rooms.get(room.id);
        if (fresh) room.background = fresh.background;
      }
      const characters = new Map(source.characters.map((character) => [character.id, character]));
      for (const character of project.characters) {
        const fresh = characters.get(character.id);
        if (!fresh) continue;
        character.sprites = fresh.sprites;
        character.portrait = fresh.portrait;
        character.animations = fresh.animations;
        character.talkAnimationId = fresh.talkAnimationId;
      }
      const items = new Map(source.items.map((item) => [item.id, item]));
      for (const item of project.items) {
        const fresh = items.get(item.id);
        if (fresh) item.icon = fresh.icon;
      }
      const activities = new Map((source.activities ?? []).map((activity) => [activity.id, activity]));
      for (const activity of project.activities ?? []) {
        const fresh = activities.get(activity.id);
        if (!fresh?.cardGame || !activity.cardGame) continue;
        const cards = new Map(fresh.cardGame.cards.map((card) => [card.label, card]));
        for (const card of activity.cardGame.cards) {
          const newArt = cards.get(card.label)?.art;
          if (newArt) card.art = newArt;
        }
      }
      if (project.titleScreen && source.titleScreen) project.titleScreen.background = source.titleScreen.background;
      project.artVersion = 2;
    } catch {
      // Keep the existing artwork if a canvas is unavailable in this environment.
    }
  }
  migrateWitchsPathProject(project);
  return project;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveProject(project: Project): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(project, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return;
  } catch {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(project));
    } catch {
      // Storage unavailable; autosave is best-effort.
    }
  }
}

export async function loadProject(): Promise<Project | null> {
  try {
    const db = await openDb();
    const value = await new Promise<Project | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).get(KEY);
      request.onsuccess = () => resolve((request.result as Project | undefined) ?? null);
      request.onerror = () => reject(request.error);
    });
    db.close();
    if (value) return normalizeProject(value);
  } catch {
    // fall through to localStorage
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? normalizeProject(JSON.parse(raw) as Project) : null;
  } catch {
    return null;
  }
}

export function downloadFile(filename: string, content: string, mime = 'application/json'): void {
  downloadBlob(filename, content, mime);
}

export function downloadBlob(filename: string, content: string | Blob | ArrayBuffer | Uint8Array, mime = 'application/octet-stream'): void {
  const blob = new Blob([content as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'adventure'
  );
}
