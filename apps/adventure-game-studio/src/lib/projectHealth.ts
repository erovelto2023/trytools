import type { Action, Project, Selection } from '../types';
import { assetByteSize, assetUsageCount, imageSlots } from './assetRegistry';

export type HealthSeverity = 'error' | 'warning' | 'info';

export interface HealthIssue {
  id: string;
  severity: HealthSeverity;
  title: string;
  detail: string;
  target?: Selection;
}

export interface FlagUsage {
  flag: string;
  set: number;
  read: number;
}

export interface HealthReport {
  issues: HealthIssue[];
  stats: {
    rooms: number;
    characters: number;
    items: number;
    actions: number;
    flags: number;
    assets: number;
    projectBytes: number;
    assetBytes: number;
  };
}

export function visitActionLists(project: Project, visit: (action: Action) => void): void {
  const walk = (actions: Action[] | undefined) => {
    for (const action of actions ?? []) {
      visit(action);
      if (action.type === 'ifFlag' || action.type === 'ifItem' || action.type === 'ifVariable') {
        walk(action.then);
        walk(action.otherwise);
      } else if (action.type === 'choice') {
        for (const option of action.options) walk(option.actions);
      } else if (action.type === 'openActivity') {
        walk(action.onSuccess);
        walk(action.onFailure);
        walk(action.onCancel);
      }
    }
  };

  for (const room of project.rooms) {
    walk(room.onEnter);
    for (const hotspot of room.hotspots) {
      walk(hotspot.interactions.look);
      walk(hotspot.interactions.interact);
      walk(hotspot.interactions.talk);
      for (const actions of Object.values(hotspot.interactions.use)) walk(actions);
    }
  }
  for (const character of project.characters) {
    walk(character.interactions.look);
    walk(character.interactions.interact);
    walk(character.interactions.talk);
    for (const actions of Object.values(character.interactions.use)) walk(actions);
    for (const topic of character.dialog) walk(topic.actions);
  }
  for (const combination of project.combinations ?? []) walk(combination.actions);
  for (const script of project.scripts ?? []) walk(script.actions);
  for (const quest of project.quests ?? []) {
    walk(quest.rewards);
    for (const stage of quest.stages) {
      walk(stage.onEnter);
      walk(stage.onComplete);
    }
  }
}

export function collectFlags(project: Project): FlagUsage[] {
  const usage = new Map<string, FlagUsage>();
  const get = (flag: string) => {
    if (!usage.has(flag)) usage.set(flag, { flag, set: 0, read: 0 });
    return usage.get(flag)!;
  };

  visitActionLists(project, (action) => {
    if (action.type === 'setFlag' && action.flag) get(action.flag).set += 1;
    if (action.type === 'ifFlag' && action.flag) get(action.flag).read += 1;
  });

  for (const character of project.characters) {
    for (const topic of character.dialog) {
      if ((topic.condition.type === 'flag' || topic.condition.type === 'noFlag') && topic.condition.key) {
        get(topic.condition.key).read += 1;
      }
    }
  }

  return [...usage.values()].sort((a, b) => a.flag.localeCompare(b.flag));
}

export function analyzeProject(project: Project): HealthReport {
  const issues: HealthIssue[] = [];
  const seen = new Set<string>();
  const add = (issue: HealthIssue) => {
    if (seen.has(issue.id)) return;
    seen.add(issue.id);
    issues.push(issue);
  };
  const roomIds = new Set(project.rooms.map((room) => room.id));
  const characterIds = new Set(project.characters.map((character) => character.id));
  const itemIds = new Set(project.items.map((item) => item.id));
  const audioIds = new Set((project.audio ?? []).map((clip) => clip.id));
  const scriptIds = new Set((project.scripts ?? []).map((script) => script.id));
  const variableNames = new Set((project.variables ?? []).map((variable) => variable.name));
  const journalIds = new Set((project.journal ?? []).map((entry) => entry.id));
  const activityIds = new Set((project.activities ?? []).map((activity) => activity.id));
  const questIds = new Set((project.quests ?? []).map((quest) => quest.id));
  const questStages = new Map(
    (project.quests ?? []).map((quest) => [quest.id, new Set(quest.stages.map((stage) => stage.id))]),
  );
  const questObjectives = new Map(
    (project.quests ?? []).map((quest) => [
      quest.id,
      new Set(quest.stages.flatMap((stage) => stage.objectives.map((objective) => objective.id))),
    ]),
  );
  const inbound = new Map<string, number>();
  let actionCount = 0;

  if (!project.characters.some((character) => character.isPlayer)) {
    add({
      id: 'player-missing',
      severity: 'error',
      title: 'No player character',
      detail: 'Choose one character as the player before exporting.',
      target: { kind: 'project' },
    });
  }

  if (!project.startRoomId || !roomIds.has(project.startRoomId)) {
    add({
      id: 'start-room-missing',
      severity: 'error',
      title: 'Starting room is missing',
      detail: 'The game cannot start until a valid starting room is selected.',
      target: { kind: 'project' },
    });
  }

  for (const room of project.rooms) {
    if (!room.background) {
      add({
        id: `room-bg-${room.id}`,
        severity: 'warning',
        title: `${room.name} has no background`,
        detail: 'The room will render with its placeholder colour.',
        target: { kind: 'room', roomId: room.id },
      });
    }
    if (!room.walkable.length) {
      add({
        id: `room-walk-${room.id}`,
        severity: 'info',
        title: `${room.name} has no walkable area`,
        detail: 'The runtime treats the whole room as walkable when no area is drawn.',
        target: { kind: 'room', roomId: room.id },
      });
    }
  }

  visitActionLists(project, (action) => {
    actionCount += 1;
    if (action.type === 'goToRoom') {
      if (!action.roomId || !roomIds.has(action.roomId)) {
        add({
          id: `missing-room-${action.id}`,
          severity: 'error',
          title: 'Action points to a missing room',
          detail: `Go to room references “${action.roomId || '(empty)'}”, which no longer exists.`,
          target: { kind: 'project' },
        });
      } else {
        inbound.set(action.roomId, (inbound.get(action.roomId) ?? 0) + 1);
      }
    }
    if (
      (action.type === 'giveItem' || action.type === 'removeItem' || action.type === 'ifItem') &&
      action.itemId &&
      !itemIds.has(action.itemId)
    ) {
      add({
        id: `missing-item-${action.id}`,
        severity: 'error',
        title: 'Action points to a missing item',
        detail: `An action references an inventory item that no longer exists.`,
        target: { kind: 'project' },
      });
    }
    if (
      (action.type === 'moveCharacter' || action.type === 'faceDirection' || action.type === 'animate') &&
      action.characterId &&
      !characterIds.has(action.characterId)
    ) {
      add({
        id: `missing-character-${action.id}`,
        severity: 'error',
        title: 'Action points to a missing character',
        detail: 'A movement or animation action references a deleted character.',
        target: { kind: 'project' },
      });
    }
    if (
      action.type === 'say' &&
      action.speaker !== 'narrator' &&
      action.speaker !== 'player' &&
      !characterIds.has(action.speaker)
    ) {
      add({
        id: `missing-speaker-${action.id}`,
        severity: 'warning',
        title: 'Line has a missing speaker',
        detail: 'The line will fall back to the narrator.',
        target: { kind: 'project' },
      });
    }
    if ((action.type === 'playSound' || action.type === 'playMusic') && action.type === 'playSound' && action.soundId && !audioIds.has(action.soundId)) {
      add({
        id: `missing-audio-${action.id}`,
        severity: 'warning',
        title: 'Action points to missing audio',
        detail: 'The sound will not play until it is re-added to the audio library.',
        target: { kind: 'project' },
      });
    }
    if (action.type === 'playMusic' && action.musicId && !audioIds.has(action.musicId)) {
      add({
        id: `missing-music-${action.id}`,
        severity: 'warning',
        title: 'Action points to missing music',
        detail: 'The music will not play until it is re-added to the audio library.',
        target: { kind: 'project' },
      });
    }
    if (action.type === 'runScript' && action.scriptId && !scriptIds.has(action.scriptId)) {
      add({
        id: `missing-script-${action.id}`,
        severity: 'error',
        title: 'Action points to a missing action group',
        detail: 'Reusable action groups were renamed or deleted after this action was created.',
        target: { kind: 'project' },
      });
    }
    if (
      (action.type === 'setVariable' || action.type === 'addVariable' || action.type === 'ifVariable') &&
      action.variable &&
      !variableNames.has(action.variable)
    ) {
      add({
        id: `missing-variable-${action.id}`,
        severity: 'error',
        title: 'Action points to a missing variable',
        detail: `The variable “${action.variable}” no longer exists.`,
        target: { kind: 'project' },
      });
    }
    if (action.type === 'journal' && action.entryId && !journalIds.has(action.entryId)) {
      add({
        id: `missing-journal-${action.id}`,
        severity: 'warning',
        title: 'Action points to a missing journal entry',
        detail: 'The journal update will be ignored until the entry is restored.',
        target: { kind: 'project' },
      });
    }
    if (action.type === 'openActivity' && action.activityId && !activityIds.has(action.activityId)) {
      add({
        id: `missing-activity-${action.id}`,
        severity: 'error',
        title: 'Action opens a missing activity',
        detail: 'The activity was renamed or deleted after this action was created.',
        target: { kind: 'project' },
      });
    }
    if (
      (action.type === 'setQuest' || action.type === 'advanceQuest' || action.type === 'completeObjective') &&
      action.questId &&
      !questIds.has(action.questId)
    ) {
      add({
        id: `missing-quest-${action.id}`,
        severity: 'error',
        title: 'Action points to a missing quest',
        detail: 'The quest was renamed or deleted after this action was created.',
        target: { kind: 'project' },
      });
    }
    if (
      action.type === 'advanceQuest' &&
      action.questId &&
      action.stageId &&
      !questStages.get(action.questId)?.has(action.stageId)
    ) {
      add({
        id: `missing-quest-stage-${action.id}`,
        severity: 'warning',
        title: 'Quest action points to a missing stage',
        detail: 'The stage will be skipped if it no longer exists.',
        target: { kind: 'project' },
      });
    }
    if (
      action.type === 'completeObjective' &&
      action.questId &&
      action.objectiveId &&
      !questObjectives.get(action.questId)?.has(action.objectiveId)
    ) {
      add({
        id: `missing-quest-objective-${action.id}`,
        severity: 'warning',
        title: 'Quest action points to a missing objective',
        detail: 'The objective will not be completed if it no longer exists.',
        target: { kind: 'project' },
      });
    }
  });

  for (const character of project.characters) {
    for (const topic of character.dialog) {
      if (
        (topic.condition.type === 'hasItem' || topic.condition.type === 'noItem') &&
        topic.condition.key &&
        !itemIds.has(topic.condition.key)
      ) {
        add({
          id: `missing-topic-item-${topic.id}`,
          severity: 'warning',
          title: 'Dialogue condition uses a missing item',
          detail: `The reply “${topic.option}” can never show.`,
          target: { kind: 'dialog', characterId: character.id },
        });
      }
      if ((topic.condition.type === 'flag' || topic.condition.type === 'noFlag') && !topic.condition.key) {
        add({
          id: `empty-topic-flag-${topic.id}`,
          severity: 'warning',
          title: 'Dialogue condition has no flag',
          detail: `The reply “${topic.option}” has an empty flag condition.`,
          target: { kind: 'dialog', characterId: character.id },
        });
      }
      if (
        topic.condition.type === 'variable' &&
        topic.condition.key &&
        !variableNames.has(topic.condition.key)
      ) {
        add({
          id: `missing-topic-variable-${topic.id}`,
          severity: 'warning',
          title: 'Dialogue condition uses a missing variable',
          detail: `The reply “${topic.option}” references a variable that no longer exists.`,
          target: { kind: 'dialog', characterId: character.id },
        });
      }
      if (
        (topic.condition.type === 'questActive' ||
          topic.condition.type === 'questComplete' ||
          topic.condition.type === 'questStage' ||
          topic.condition.type === 'questObjective') &&
        topic.condition.key &&
        !questIds.has(topic.condition.key)
      ) {
        add({
          id: `missing-topic-quest-${topic.id}`,
          severity: 'warning',
          title: 'Dialogue condition uses a missing quest',
          detail: `The reply “${topic.option}” references a quest that no longer exists.`,
          target: { kind: 'dialog', characterId: character.id },
        });
      }
      if (
        topic.condition.type === 'activitySolved' &&
        topic.condition.key &&
        !activityIds.has(topic.condition.key)
      ) {
        add({
          id: `missing-topic-activity-${topic.id}`,
          severity: 'warning',
          title: 'Dialogue condition uses a missing activity',
          detail: `The reply “${topic.option}” references an activity that no longer exists.`,
          target: { kind: 'dialog', characterId: character.id },
        });
      }
    }
  }

  for (const activity of project.activities ?? []) {
    const widgetIds = new Set(activity.widgets.map((widget) => widget.id));
    for (const widget of activity.widgets) {
      if (!widget.id) {
        add({
          id: `activity-widget-empty-${activity.id}`,
          severity: 'warning',
          title: `Activity “${activity.name}” has an unnamed widget`,
          detail: 'Give every widget an ID so checks can target it.',
          target: { kind: 'project' },
        });
      }
      if ((widget.type === 'choice' || widget.type === 'sequence') && !(widget.options ?? []).length) {
        add({
          id: `activity-widget-options-${activity.id}-${widget.id}`,
          severity: 'warning',
          title: `Activity “${activity.name}” has an empty choice widget`,
          detail: 'Add at least one option or players will have nothing to select.',
          target: { kind: 'project' },
        });
      }
    }
    for (const check of activity.checks) {
      if (!widgetIds.has(check.widgetId)) {
        add({
          id: `activity-check-${activity.id}-${check.widgetId}`,
          severity: 'warning',
          title: `Activity “${activity.name}” has a check with no widget`,
          detail: 'The check will be ignored until it targets an existing widget.',
          target: { kind: 'project' },
        });
      }
    }
    if (!activity.checks.length && activity.kind !== 'cards') {
      add({
        id: `activity-no-checks-${activity.id}`,
        severity: 'info',
        title: `Activity “${activity.name}” has no checks`,
        detail: 'An activity with no checks succeeds immediately when submitted.',
        target: { kind: 'project' },
      });
    }
    if (activity.kind === 'cards') {
      if (!activity.cardGame) {
        add({
          id: `activity-card-game-missing-${activity.id}`,
          severity: 'warning',
          title: `Card activity “${activity.name}” has no card game setup`,
          detail: 'Add cards, a deck and at least one scoring set before using it.',
          target: { kind: 'project' },
        });
        continue;
      }
      const game = activity.cardGame;
      const labels = new Set(game.cards.map((card) => card.label));
      const isAdventure = game.mode === 'adventure';
      const isMystery = game.mode === 'mystery';
      if (!game.cards.length && !isMystery) {
        add({
          id: `activity-card-cards-${activity.id}`,
          severity: 'warning',
          title: `Card activity “${activity.name}” has no card definitions`,
          detail: 'Define the cards used by the deck, hand, scoring sets or encounters.',
          target: { kind: 'project' },
        });
      }
      if (isAdventure && !(game.encounters ?? []).length) {
        add({
          id: `activity-card-encounters-${activity.id}`,
          severity: 'warning',
          title: `Card activity “${activity.name}” has no encounters`,
          detail: 'Add at least one encounter so the adventure has a goal.',
          target: { kind: 'project' },
        });
      }
      if (isMystery) {
        const categories = game.mystery?.categories ?? [];
        if (categories.length < 2) {
          add({
            id: `activity-mystery-categories-${activity.id}`,
            severity: 'warning',
            title: `Mystery activity “${activity.name}” needs more categories`,
            detail: 'Add at least two categories to the hidden solution.',
            target: { kind: 'project' },
          });
        }
        for (const category of categories) {
          if (category.cards.length < 2) {
            add({
              id: `activity-mystery-category-${activity.id}-${category.id}`,
              severity: 'warning',
              title: `Mystery category “${category.label}” has too few cards`,
              detail: 'Each category needs at least two possible cards.',
              target: { kind: 'project' },
            });
          }
          if (new Set(category.cards).size !== category.cards.length) {
            add({
              id: `activity-mystery-duplicate-${activity.id}-${category.id}`,
              severity: 'warning',
              title: `Mystery category “${category.label}” has duplicate cards`,
              detail: 'Duplicate entries can never be distinguished by an accusation.',
              target: { kind: 'project' },
            });
          }
        }
      }
      if (!isAdventure && !isMystery && !game.rules.length) {
        add({
          id: `activity-card-rules-${activity.id}`,
          severity: 'warning',
          title: `Card activity “${activity.name}” has no scoring sets`,
          detail: 'No play can validate until at least one set is defined.',
          target: { kind: 'project' },
        });
      }
      if (!isMystery && !game.deck.length && !game.startingHand.length) {
        add({
          id: `activity-card-deck-${activity.id}`,
          severity: 'warning',
          title: `Card activity “${activity.name}” has an empty deck`,
          detail: 'Add card counts to the deck or starting hand.',
          target: { kind: 'project' },
        });
      }
      if (!isMystery && game.handSize > game.deck.length + game.startingHand.length) {
        add({
          id: `activity-card-hand-size-${activity.id}`,
          severity: 'warning',
          title: `Card activity “${activity.name}” has too few cards for its hand size`,
          detail: `The hand size is ${game.handSize}, but the deck and opening hand contain only ${game.deck.length + game.startingHand.length} cards.`,
          target: { kind: 'project' },
        });
      }
      const seenLabels = new Set<string>();
      for (const card of game.cards) {
        if (seenLabels.has(card.label)) {
          add({
            id: `activity-card-duplicate-${activity.id}-${card.label}`,
            severity: 'warning',
            title: `Card activity “${activity.name}” has duplicate labels`,
            detail: `“${card.label}” is defined more than once; deck entries resolve to the first card.`,
            target: { kind: 'project' },
          });
        }
        seenLabels.add(card.label);
      }
      const missingLabel = (label: string, source: string) =>
        add({
          id: `activity-card-label-${activity.id}-${source}-${label}`,
          severity: 'warning',
          title: `Card ${source} references an undefined card`,
          detail: `“${label}” is not defined in the card list.`,
          target: { kind: 'project' },
        });
      game.deck.forEach((label) => {
        if (!labels.has(label)) missingLabel(label, 'deck');
      });
      game.startingHand.forEach((label) => {
        if (!labels.has(label)) missingLabel(label, 'hand');
      });
      for (const rule of game.rules) {
        if (!rule.cards.length) {
          add({
            id: `activity-card-rule-empty-${activity.id}-${rule.id}`,
            severity: 'warning',
            title: `Card set “${rule.name}” is empty`,
            detail: 'An empty set can never be played.',
            target: { kind: 'project' },
          });
        }
        rule.cards.forEach((label) => {
          if (!labels.has(label)) missingLabel(label, `set ${rule.name}`);
        });
      }
      if (!isMystery && game.targetScore < 1) {
        add({
          id: `activity-card-target-${activity.id}`,
          severity: 'warning',
          title: `Card activity “${activity.name}” has no target score`,
          detail: 'Set a positive target score so the activity can be won.',
          target: { kind: 'project' },
        });
      }
    }
  }

  for (const quest of project.quests ?? []) {
    if (!quest.stages.length) {
      add({
        id: `quest-empty-${quest.id}`,
        severity: 'warning',
        title: `Quest “${quest.title}” has no stages`,
        detail: 'Add at least one stage before starting this quest.',
        target: { kind: 'project' },
      });
    }
    for (const stage of quest.stages) {
      if (stage.journalEntryId && !journalIds.has(stage.journalEntryId)) {
        add({
          id: `quest-journal-${quest.id}-${stage.id}`,
          severity: 'warning',
          title: `Quest stage “${stage.title}” uses a missing journal entry`,
          detail: 'The stage will not update the journal until the entry is restored.',
          target: { kind: 'project' },
        });
      }
    }
  }

  for (const combination of project.combinations ?? []) {
    const pairs: [string, string][] = [
      ['itemA', combination.itemA],
      ['itemB', combination.itemB],
    ];
    for (const [key, itemId] of pairs) {
      if (itemId && !itemIds.has(itemId)) {
        add({
          id: `missing-combo-${key}-${combination.id}`,
          severity: 'error',
          title: 'Item combination uses a missing item',
          detail: 'The combination cannot be completed.',
          target: { kind: 'project' },
        });
      }
    }
    if (combination.resultItemId && !itemIds.has(combination.resultItemId)) {
      add({
        id: `missing-combo-result-${combination.id}`,
        severity: 'error',
        title: 'Item combination result is missing',
        detail: 'The result item no longer exists.',
        target: { kind: 'project' },
      });
    }
  }

  const flags = collectFlags(project);
  for (const flag of flags) {
    if (flag.read > 0 && flag.set === 0) {
      add({
        id: `flag-unset-${flag.flag}`,
        severity: 'warning',
        title: `Flag “${flag.flag}” is read but never set`,
        detail: 'That condition will always take the false branch.',
        target: { kind: 'project' },
      });
    } else if (flag.set > 0 && flag.read === 0) {
      add({
        id: `flag-unread-${flag.flag}`,
        severity: 'info',
        title: `Flag “${flag.flag}” is set but never read`,
        detail: 'It may be leftover state; keep it if another system depends on it.',
        target: { kind: 'project' },
      });
    }
  }

  if (project.rooms.length > 1) {
    for (const room of project.rooms) {
      if (room.id !== project.startRoomId && !inbound.get(room.id)) {
        add({
          id: `room-unreachable-${room.id}`,
          severity: 'warning',
          title: `${room.name} has no incoming exit`,
          detail: 'No Go to room action targets this room. It may be unreachable.',
          target: { kind: 'room', roomId: room.id },
        });
      }
    }
  }

  for (const asset of project.assets ?? []) {
    if (assetUsageCount(project, asset.id) === 0) {
      add({
        id: `asset-unused-${asset.id}`,
        severity: 'info',
        title: `Unused asset: ${asset.name}`,
        detail: 'The image is stored in the project but no field references it.',
        target: { kind: 'project' },
      });
    }
  }

  const projectBytes = new Blob([JSON.stringify(project)]).size;
  const assetBytes = (project.assets ?? []).reduce((sum, asset) => sum + assetByteSize(asset), 0);
  if (projectBytes > 30 * 1024 * 1024) {
    add({
      id: 'project-size',
      severity: 'warning',
      title: 'Project is very large',
      detail: `The project is ${(projectBytes / 1024 / 1024).toFixed(1)} MB. Consider compressing backgrounds and audio before exporting.`,
      target: { kind: 'project' },
    });
  }

  const imageRefs = imageSlots(project).filter((slot) => !!slot.get()).length;
  if (imageRefs > 0 && !project.assets?.length) {
    add({
      id: 'assets-not-compacted',
      severity: 'info',
      title: 'Image assets have not been compacted',
      detail: 'Use the asset library to deduplicate embedded images.',
      target: { kind: 'project' },
    });
  }

  const order: Record<HealthSeverity, number> = { error: 0, warning: 1, info: 2 };
  issues.sort((a, b) => order[a.severity] - order[b.severity] || a.title.localeCompare(b.title));

  return {
    issues,
    stats: {
      rooms: project.rooms.length,
      characters: project.characters.length,
      items: project.items.length,
      actions: actionCount,
      flags: flags.length,
      assets: project.assets?.length ?? 0,
      projectBytes,
      assetBytes,
    },
  };
}
