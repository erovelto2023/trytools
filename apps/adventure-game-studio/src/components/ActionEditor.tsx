import React from 'react';
import type { Action, ComparisonOperator, Project, VariableDefinition } from '../types';
import { newAction, newChoiceOption } from '../lib/defaults';
import { Button, Select, TextInput, Toggle } from './common';
import { FlagInput } from './FlagInput';

const LABELS: Record<Action['type'], string> = {
  say: 'Say',
  giveItem: 'Give item',
  removeItem: 'Take item',
  setFlag: 'Set flag',
  setVariable: 'Set variable',
  addVariable: 'Add to variable',
  ifFlag: 'If flag…',
  ifVariable: 'If variable…',
  ifItem: 'If has item…',
  goToRoom: 'Go to room',
  addScore: 'Add score',
  wait: 'Wait',
  playSound: 'Play sound',
  playMusic: 'Play music',
  stopMusic: 'Stop music',
  moveCharacter: 'Move character',
  faceDirection: 'Face direction',
  animate: 'Animate character',
  transition: 'Transition',
  shake: 'Screen shake',
  choice: 'Player choice',
  runScript: 'Run action group',
  journal: 'Journal entry',
  openActivity: 'Open activity',
  setQuest: 'Set quest state',
  advanceQuest: 'Advance quest',
  completeObjective: 'Complete objective',
  win: 'End game',
};

const ADD_ORDER: Action['type'][] = [
  'say',
  'giveItem',
  'removeItem',
  'setFlag',
  'setVariable',
  'addVariable',
  'ifFlag',
  'ifVariable',
  'ifItem',
  'goToRoom',
  'addScore',
  'wait',
  'playSound',
  'playMusic',
  'stopMusic',
  'moveCharacter',
  'faceDirection',
  'animate',
  'transition',
  'shake',
  'choice',
  'runScript',
  'journal',
  'openActivity',
  'setQuest',
  'advanceQuest',
  'completeObjective',
  'win',
];

const OPERATOR_LABELS: Record<ComparisonOperator, string> = {
  eq: 'is',
  ne: 'is not',
  gt: 'is greater than',
  gte: 'is at least',
  lt: 'is less than',
  lte: 'is at most',
  contains: 'contains',
};

function findVariable(project: Project, name: string): VariableDefinition | undefined {
  return (project.variables ?? []).find((variable) => variable.name === name);
}

function VariableValueInput({
  variable,
  value,
  onChange,
}: {
  variable: VariableDefinition | undefined;
  value: string | number | boolean;
  onChange: (value: string | number | boolean) => void;
}) {
  if (variable?.type === 'boolean') {
    return (
      <Select value={String(value === true || value === 'true')} onChange={(event) => onChange(event.target.value === 'true')}>
        <option value="false">false</option>
        <option value="true">true</option>
      </Select>
    );
  }
  if (variable?.type === 'number') {
    return (
      <TextInput
        type="number"
        value={String(value ?? '')}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
      />
    );
  }
  return <TextInput value={String(value ?? '')} onChange={(event) => onChange(event.target.value)} />;
}

function ActionCard({
  action,
  index,
  total,
  actions,
  onChange,
  project,
  depth,
}: {
  action: Action;
  index: number;
  total: number;
  actions: Action[];
  onChange: (actions: Action[]) => void;
  project: Project;
  depth: number;
}) {
  const replace = (patch: Record<string, unknown>) => {
    onChange(actions.map((item) => (item.id === action.id ? ({ ...item, ...patch } as Action) : item)));
  };
  const move = (direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= actions.length) return;
    const copy = [...actions];
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;
    onChange(copy);
  };
  const remove = () => onChange(actions.filter((item) => item.id !== action.id));

  const player = project.characters.find((c) => c.isPlayer);
  const speakerKnown =
    action.type !== 'say' ||
    action.speaker === 'narrator' ||
    action.speaker === 'player' ||
    project.characters.some((c) => c.id === action.speaker);

  return (
    <div className={`action-card depth-${depth}`}>
      <div className="action-head">
        <span className="action-badge">{LABELS[action.type]}</span>
        <span className="action-tools">
          <button type="button" className="tiny-btn" onClick={() => move(-1)} disabled={index === 0} title="Move up">
            ↑
          </button>
          <button
            type="button"
            className="tiny-btn"
            onClick={() => move(1)}
            disabled={index === total - 1}
            title="Move down"
          >
            ↓
          </button>
          <button type="button" className="tiny-btn danger" onClick={remove} title="Remove action">
            ✕
          </button>
        </span>
      </div>

      <div className="action-body">
        {action.type === 'say' && (
          <div className="action-fields">
            <Select
              value={action.speaker}
              onChange={(event) => replace({ speaker: event.target.value })}
              aria-label="Speaker"
            >
              <option value="narrator">Narrator</option>
              {player && <option value="player">{player.name} (player)</option>}
              {project.characters
                .filter((c) => !c.isPlayer)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              {!speakerKnown && <option value={action.speaker}>(missing character)</option>}
            </Select>
            <TextInput
              value={action.text}
              placeholder="What is said…"
              onChange={(event) => replace({ text: event.target.value })}
            />
          </div>
        )}

        {(action.type === 'giveItem' || action.type === 'removeItem') && (
          <Select value={action.itemId} onChange={(event) => replace({ itemId: event.target.value })}>
            <option value="">Choose an inventory item…</option>
            {project.items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        )}

        {action.type === 'setFlag' && (
          <div className="action-fields">
            <FlagInput
              value={action.flag}
              placeholder="flag_name"
              onChange={(event) => replace({ flag: event.target.value })}
            />
            <Select value={String(action.value)} onChange={(event) => replace({ value: event.target.value === 'true' })}>
              <option value="true">set to true</option>
              <option value="false">set to false</option>
            </Select>
          </div>
        )}

        {action.type === 'setVariable' && (
          <div className="action-fields">
            <Select value={action.variable} onChange={(event) => replace({ variable: event.target.value })}>
              <option value="">Choose a variable…</option>
              {(project.variables ?? []).map((variable) => (
                <option key={variable.name} value={variable.name}>
                  {variable.name} ({variable.type})
                </option>
              ))}
            </Select>
            <VariableValueInput
              variable={findVariable(project, action.variable)}
              value={action.value}
              onChange={(value) => replace({ value })}
            />
          </div>
        )}

        {action.type === 'addVariable' && (
          <div className="action-fields">
            <Select value={action.variable} onChange={(event) => replace({ variable: event.target.value })}>
              <option value="">Choose a variable…</option>
              {(project.variables ?? []).map((variable) => (
                <option key={variable.name} value={variable.name}>
                  {variable.name} ({variable.type})
                </option>
              ))}
            </Select>
            <TextInput
              type="number"
              value={action.amount}
              aria-label="Amount"
              onChange={(event) => replace({ amount: Number(event.target.value) || 0 })}
            />
          </div>
        )}

        {action.type === 'ifFlag' && (
          <div className="action-fields">
            <FlagInput
              value={action.flag}
              placeholder="flag_name"
              onChange={(event) => replace({ flag: event.target.value })}
            />
            <Select value={String(action.value)} onChange={(event) => replace({ value: event.target.value === 'true' })}>
              <option value="true">is true</option>
              <option value="false">is false</option>
            </Select>
          </div>
        )}

        {action.type === 'ifVariable' && (
          <div className="action-fields">
            <Select value={action.variable} onChange={(event) => replace({ variable: event.target.value })}>
              <option value="">Choose a variable…</option>
              {(project.variables ?? []).map((variable) => (
                <option key={variable.name} value={variable.name}>
                  {variable.name} ({variable.type})
                </option>
              ))}
            </Select>
            <div className="pair">
              <Select
                value={action.operator}
                aria-label="Comparison"
                onChange={(event) => replace({ operator: event.target.value as ComparisonOperator })}
              >
                {(Object.keys(OPERATOR_LABELS) as ComparisonOperator[]).map((operator) => (
                  <option key={operator} value={operator}>
                    {OPERATOR_LABELS[operator]}
                  </option>
                ))}
              </Select>
              <VariableValueInput
                variable={findVariable(project, action.variable)}
                value={action.value}
                onChange={(value) => replace({ value: String(value) })}
              />
            </div>
          </div>
        )}

        {action.type === 'ifItem' && (
          <Select value={action.itemId} onChange={(event) => replace({ itemId: event.target.value })}>
            <option value="">Choose an item…</option>
            {project.items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        )}

        {action.type === 'goToRoom' && (
          <div className="action-fields action-fields-room">
            <Select value={action.roomId} onChange={(event) => replace({ roomId: event.target.value })}>
              <option value="">Choose a room…</option>
              {project.rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </Select>
            <div className="pair">
              <TextInput
                type="number"
                placeholder="start X"
                value={action.x ?? ''}
                onChange={(event) => replace({ x: event.target.value === '' ? null : Number(event.target.value) })}
              />
              <TextInput
                type="number"
                placeholder="start Y"
                value={action.y ?? ''}
                onChange={(event) => replace({ y: event.target.value === '' ? null : Number(event.target.value) })}
              />
            </div>
          </div>
        )}

        {action.type === 'addScore' && (
          <TextInput
            type="number"
            value={action.amount}
            onChange={(event) => replace({ amount: Number(event.target.value) })}
          />
        )}

        {action.type === 'wait' && (
          <TextInput
            type="number"
            step={100}
            value={action.ms}
            onChange={(event) => replace({ ms: Number(event.target.value) })}
          />
        )}

        {action.type === 'playSound' && (
          <div className="action-fields">
            <Select value={action.soundId} onChange={(event) => replace({ soundId: event.target.value })}>
              <option value="">Choose a sound…</option>
              {(project.audio ?? []).map((clip) => (
                <option key={clip.id} value={clip.id}>{clip.name} ({clip.kind})</option>
              ))}
            </Select>
            <TextInput
              type="number"
              min={0}
              max={1}
              step={0.1}
              value={action.volume}
              aria-label="Volume"
              onChange={(event) => replace({ volume: Math.max(0, Math.min(1, Number(event.target.value) || 0)) })}
            />
          </div>
        )}

        {action.type === 'playMusic' && (
          <div className="action-fields">
            <Select value={action.musicId} onChange={(event) => replace({ musicId: event.target.value })}>
              <option value="">Choose music…</option>
              {(project.audio ?? []).map((clip) => (
                <option key={clip.id} value={clip.id}>{clip.name}</option>
              ))}
            </Select>
            <TextInput
              type="number"
              min={0}
              step={100}
              value={action.fadeMs}
              aria-label="Fade milliseconds"
              onChange={(event) => replace({ fadeMs: Math.max(0, Number(event.target.value) || 0) })}
            />
          </div>
        )}

        {action.type === 'stopMusic' && (
          <TextInput
            type="number"
            min={0}
            step={100}
            value={action.fadeMs}
            aria-label="Fade milliseconds"
            onChange={(event) => replace({ fadeMs: Math.max(0, Number(event.target.value) || 0) })}
          />
        )}

        {action.type === 'moveCharacter' && (
          <div className="action-fields">
            <Select value={action.characterId} onChange={(event) => replace({ characterId: event.target.value })}>
              <option value="">Choose a character…</option>
              {project.characters.map((character) => (
                <option key={character.id} value={character.id}>{character.name}</option>
              ))}
            </Select>
            <div className="pair">
              <TextInput type="number" value={action.x} aria-label="X" onChange={(event) => replace({ x: Number(event.target.value) })} />
              <TextInput type="number" value={action.y} aria-label="Y" onChange={(event) => replace({ y: Number(event.target.value) })} />
            </div>
          </div>
        )}

        {action.type === 'faceDirection' && (
          <div className="action-fields">
            <Select value={action.characterId} onChange={(event) => replace({ characterId: event.target.value })}>
              <option value="">Choose a character…</option>
              {project.characters.map((character) => (
                <option key={character.id} value={character.id}>{character.name}</option>
              ))}
            </Select>
            <Select value={action.direction} onChange={(event) => replace({ direction: event.target.value })}>
              <option value="down">Forward</option>
              <option value="left">Left</option>
              <option value="right">Right</option>
              <option value="up">Back</option>
            </Select>
          </div>
        )}

        {action.type === 'animate' && (
          <div className="action-fields">
            <Select value={action.characterId} onChange={(event) => replace({ characterId: event.target.value })}>
              <option value="">Choose a character…</option>
              {project.characters.map((character) => (
                <option key={character.id} value={character.id}>{character.name}</option>
              ))}
            </Select>
            <Select value={action.animationId} onChange={(event) => replace({ animationId: event.target.value })}>
              <option value="">Choose an animation…</option>
              {(project.characters.find((character) => character.id === action.characterId)?.animations ?? []).map((animation) => (
                <option key={animation.id} value={animation.id}>{animation.name}</option>
              ))}
            </Select>
            <Toggle checked={action.wait} onChange={(value) => replace({ wait: value })} label="Wait for one cycle" />
          </div>
        )}

        {action.type === 'transition' && (
          <div className="action-fields">
            <Select value={action.style} onChange={(event) => replace({ style: event.target.value })}>
              <option value="fade">Fade</option>
              <option value="wipe">Wipe</option>
            </Select>
            <TextInput
              type="number"
              min={0}
              step={100}
              value={action.ms}
              onChange={(event) => replace({ ms: Math.max(0, Number(event.target.value) || 0) })}
            />
          </div>
        )}

        {action.type === 'shake' && (
          <div className="action-fields">
            <TextInput
              type="number"
              min={0}
              max={30}
              value={action.intensity}
              aria-label="Intensity"
              onChange={(event) => replace({ intensity: Math.max(0, Number(event.target.value) || 0) })}
            />
            <TextInput
              type="number"
              min={0}
              step={100}
              value={action.ms}
              aria-label="Duration"
              onChange={(event) => replace({ ms: Math.max(0, Number(event.target.value) || 0) })}
            />
          </div>
        )}

        {action.type === 'choice' && (
          <div className="choice-editor">
            <TextInput
              value={action.prompt}
              placeholder="What do you do?"
              onChange={(event) => replace({ prompt: event.target.value })}
            />
            {action.options.map((option, optionIndex) => (
              <div className="choice-option" key={option.id}>
                <div className="choice-option-head">
                  <TextInput
                    value={option.text}
                    placeholder="Choice text"
                    onChange={(event) =>
                      replace({
                        options: action.options.map((item, index) =>
                          index === optionIndex ? { ...item, text: event.target.value } : item,
                        ),
                      })
                    }
                  />
                  <button
                    className="tiny-btn danger"
                    title="Remove choice"
                    onClick={() => replace({ options: action.options.filter((_, index) => index !== optionIndex) })}
                  >
                    ✕
                  </button>
                </div>
                <ActionListEditor
                  actions={option.actions}
                  onChange={(next) =>
                    replace({
                      options: action.options.map((item, index) =>
                        index === optionIndex ? { ...item, actions: next } : item,
                      ),
                    })
                  }
                  project={project}
                  depth={depth + 1}
                />
              </div>
            ))}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => replace({ options: [...action.options, newChoiceOption()] })}
            >
              + Add choice
            </Button>
          </div>
        )}

        {action.type === 'runScript' && (
          <Select value={action.scriptId} onChange={(event) => replace({ scriptId: event.target.value })}>
            <option value="">Choose an action group…</option>
            {(project.scripts ?? []).map((script) => (
              <option key={script.id} value={script.id}>{script.name}</option>
            ))}
          </Select>
        )}

        {action.type === 'journal' && (
          <div className="action-fields">
            <Select value={action.entryId} onChange={(event) => replace({ entryId: event.target.value })}>
              <option value="">Choose a journal entry…</option>
              {(project.journal ?? []).map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.title}</option>
              ))}
            </Select>
            <Select value={action.mode} onChange={(event) => replace({ mode: event.target.value })}>
              <option value="add">add to journal</option>
              <option value="complete">mark complete</option>
            </Select>
          </div>
        )}

        {action.type === 'openActivity' && (
          <div className="activity-action-editor">
            <Select value={action.activityId} onChange={(event) => replace({ activityId: event.target.value })}>
              <option value="">Choose an activity…</option>
              {(project.activities ?? []).map((activity) => (
                <option key={activity.id} value={activity.id}>
                  {activity.name} ({activity.kind})
                </option>
              ))}
            </Select>
            {(['onSuccess', 'onFailure', 'onCancel'] as const).map((branch) => (
              <div className="action-branch" key={branch}>
                <span className="branch-label">
                  {branch === 'onSuccess' ? 'On solved' : branch === 'onFailure' ? 'On failed' : 'On cancel'}
                </span>
                <ActionListEditor
                  actions={action[branch]}
                  onChange={(next) => replace({ [branch]: next })}
                  project={project}
                  depth={depth + 1}
                />
              </div>
            ))}
          </div>
        )}

        {action.type === 'setQuest' && (
          <div className="action-fields">
            <Select value={action.questId} onChange={(event) => replace({ questId: event.target.value })}>
              <option value="">Choose a quest…</option>
              {(project.quests ?? []).map((quest) => (
                <option key={quest.id} value={quest.id}>{quest.title}</option>
              ))}
            </Select>
            <Select value={action.state} onChange={(event) => replace({ state: event.target.value })}>
              <option value="active">start / activate</option>
              <option value="complete">complete</option>
              <option value="failed">fail</option>
              <option value="hidden">hide</option>
            </Select>
          </div>
        )}

        {action.type === 'advanceQuest' && (
          <div className="action-fields">
            <Select value={action.questId} onChange={(event) => replace({ questId: event.target.value, stageId: '' })}>
              <option value="">Choose a quest…</option>
              {(project.quests ?? []).map((quest) => (
                <option key={quest.id} value={quest.id}>{quest.title}</option>
              ))}
            </Select>
            <Select value={action.stageId} onChange={(event) => replace({ stageId: event.target.value })}>
              <option value="">Next stage</option>
              {(project.quests?.find((quest) => quest.id === action.questId)?.stages ?? []).map((stage) => (
                <option key={stage.id} value={stage.id}>{stage.title}</option>
              ))}
            </Select>
          </div>
        )}

        {action.type === 'completeObjective' && (
          <div className="action-fields">
            <Select value={action.questId} onChange={(event) => replace({ questId: event.target.value, objectiveId: '' })}>
              <option value="">Choose a quest…</option>
              {(project.quests ?? []).map((quest) => (
                <option key={quest.id} value={quest.id}>{quest.title}</option>
              ))}
            </Select>
            <Select value={action.objectiveId} onChange={(event) => replace({ objectiveId: event.target.value })}>
              <option value="">Choose an objective…</option>
              {(project.quests?.find((quest) => quest.id === action.questId)?.stages ?? []).flatMap((stage) =>
                stage.objectives.map((objective) => (
                  <option key={objective.id} value={objective.id}>{stage.title}: {objective.text}</option>
                )),
              )}
            </Select>
          </div>
        )}

        {action.type === 'win' && (
          <div className="action-fields action-fields-col">
            <TextInput
              value={action.title}
              placeholder="Ending title"
              onChange={(event) => replace({ title: event.target.value })}
            />
            <TextInput
              value={action.text}
              placeholder="Ending text"
              onChange={(event) => replace({ text: event.target.value })}
            />
          </div>
        )}

        {(action.type === 'ifFlag' || action.type === 'ifVariable' || action.type === 'ifItem') && (
          <div className="action-branches">
            <div className="action-branch">
              <span className="branch-label">Then</span>
              <ActionListEditor
                actions={action.then}
                onChange={(next) => replace({ then: next })}
                project={project}
                depth={depth + 1}
              />
            </div>
            <div className="action-branch">
              <span className="branch-label">Otherwise</span>
              <ActionListEditor
                actions={action.otherwise}
                onChange={(next) => replace({ otherwise: next })}
                project={project}
                depth={depth + 1}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ActionListEditor({
  actions,
  onChange,
  project,
  depth = 0,
}: {
  actions: Action[];
  onChange: (actions: Action[]) => void;
  project: Project;
  depth?: number;
}) {
  return (
    <div className={`action-list ${depth > 0 ? 'nested' : ''}`}>
      {actions.length === 0 && <p className="action-empty">No actions yet.</p>}
      {actions.map((action, index) => (
        <ActionCard
          key={action.id}
          action={action}
          index={index}
          total={actions.length}
          actions={actions}
          onChange={onChange}
          project={project}
          depth={depth}
        />
      ))}
      <div className="action-add">
        <Select
          value=""
          aria-label="Add action"
          onChange={(event) => {
            const type = event.target.value as Action['type'];
            if (!type) return;
            onChange([...actions, newAction(type)]);
          }}
        >
          <option value="">+ Add action…</option>
          {ADD_ORDER.map((type) => (
            <option key={type} value={type}>
              {LABELS[type]}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
