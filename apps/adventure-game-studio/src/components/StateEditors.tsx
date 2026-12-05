import React from 'react';
import type { JournalEntry, VariableDefinition } from '../types';
import { useProject } from '../store';
import { uid } from '../ids';
import { Badge, Button, Section, Select, TextArea, TextInput, Toggle } from './common';

function InitialValue({
  variable,
  onChange,
}: {
  variable: VariableDefinition;
  onChange: (value: string | number | boolean) => void;
}) {
  if (variable.type === 'boolean') {
    return (
      <Select
        value={String(!!variable.initial)}
        aria-label={`Starting value for ${variable.name || 'variable'}`}
        onChange={(event) => onChange(event.target.value === 'true')}
      >
        <option value="false">false</option>
        <option value="true">true</option>
      </Select>
    );
  }
  if (variable.type === 'number') {
    return (
      <TextInput
        type="number"
        value={Number(variable.initial) || 0}
        aria-label={`Starting value for ${variable.name || 'variable'}`}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
      />
    );
  }
  return (
    <TextInput
      value={String(variable.initial ?? '')}
      aria-label={`Starting value for ${variable.name || 'variable'}`}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function VariablesEditor() {
  const { project, update } = useProject();
  const variables = project.variables ?? [];

  const patch = (index: number, mutate: (variable: VariableDefinition) => void, coalesce?: string) =>
    update(
      (p) => {
        const target = p.variables?.[index];
        if (target) mutate(target);
      },
      { coalesce },
    );

  return (
    <Section
      title="Variables"
      hint="Global values for puzzles, counters and branching dialogue. Set them with actions, compare them in dialogue and conditions."
      actions={<Badge>{variables.length}</Badge>}
    >
      {variables.length === 0 && (
        <p className="muted small">No variables yet. Add one, then use “Set variable” or “If variable…” in an action list.</p>
      )}
      {variables.map((variable, index) => (
        <div className="variable-card" key={index}>
          <div className="variable-head">
            <TextInput
              value={variable.name}
              placeholder="variable_name"
              aria-label="Variable name"
              onChange={(event) =>
                patch(index, (target) => void (target.name = event.target.value), `variable-name-${index}`)
              }
            />
            <Select
              value={variable.type}
              aria-label={`Type for ${variable.name || 'variable'}`}
              onChange={(event) => {
                const type = event.target.value as VariableDefinition['type'];
                patch(index, (target) => {
                  target.type = type;
                  target.initial = type === 'boolean' ? false : type === 'number' ? 0 : '';
                });
              }}
            >
              <option value="boolean">true / false</option>
              <option value="number">number</option>
              <option value="text">text</option>
            </Select>
            <button
              className="tiny-btn danger"
              title="Delete variable"
              onClick={() =>
                update((p) => {
                  p.variables = (p.variables ?? []).filter((_, position) => position !== index);
                })
              }
            >
              ✕
            </button>
          </div>
          <div className="variable-value">
            <span>Starts as</span>
            <InitialValue variable={variable} onChange={(value) => patch(index, (target) => void (target.initial = value))} />
          </div>
        </div>
      ))}
      <Button
        size="sm"
        onClick={() =>
          update((p) => {
            p.variables = [
              ...(p.variables ?? []),
              { name: `variable_${(p.variables?.length ?? 0) + 1}`, type: 'number', initial: 0 },
            ];
          })
        }
      >
        + Add variable
      </Button>
    </Section>
  );
}

export function JournalEditor() {
  const { project, update } = useProject();
  const entries = project.journal ?? [];

  const patch = (id: string, mutate: (entry: JournalEntry) => void, coalesce?: string) =>
    update(
      (p) => {
        const target = p.journal?.find((entry) => entry.id === id);
        if (target) mutate(target);
      },
      { coalesce },
    );

  return (
    <Section
      title="Journal"
      hint="Objective and clue entries the player can read in-game. Use the “Journal entry” action to reveal or complete one."
      actions={<Badge>{entries.length}</Badge>}
    >
      {entries.length === 0 && (
        <p className="muted small">No journal entries yet. Add one to give the player a clue or objective.</p>
      )}
      {entries.map((entry) => (
        <div className="journal-card" key={entry.id}>
          <div className="journal-head">
            <TextInput
              value={entry.title}
              placeholder="Objective title"
              aria-label="Journal title"
              onChange={(event) =>
                patch(entry.id, (target) => void (target.title = event.target.value), `journal-title-${entry.id}`)
              }
            />
            <button
              className="tiny-btn danger"
              title="Delete journal entry"
              onClick={() =>
                update((p) => {
                  p.journal = (p.journal ?? []).filter((item) => item.id !== entry.id);
                })
              }
            >
              ✕
            </button>
          </div>
          <TextArea
            rows={2}
            value={entry.text}
            placeholder="What the player learns…"
            aria-label="Journal text"
            onChange={(event) =>
              patch(entry.id, (target) => void (target.text = event.target.value), `journal-text-${entry.id}`)
            }
          />
          <div className="field-row">
            <Toggle
              checked={entry.objective}
              onChange={(value) => patch(entry.id, (target) => void (target.objective = value))}
              label="Show as objective"
            />
            <Toggle
              checked={entry.initial}
              onChange={(value) => patch(entry.id, (target) => void (target.initial = value))}
              label="Active at start"
            />
          </div>
        </div>
      ))}
      <Button
        size="sm"
        onClick={() =>
          update((p) => {
            p.journal = [
              ...(p.journal ?? []),
              {
                id: uid('journal'),
                title: `Journal entry ${(p.journal?.length ?? 0) + 1}`,
                text: '',
                objective: true,
                initial: false,
              },
            ];
          })
        }
      >
        + Add journal entry
      </Button>
    </Section>
  );
}
