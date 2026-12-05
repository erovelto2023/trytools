import React from 'react';
import { useProject } from '../store';
import { newScriptGroup } from '../lib/defaults';
import { ActionListEditor } from './ActionEditor';
import { Badge, Button, Section, TextInput } from './common';

export function ScriptsEditor() {
  const { project, update, toast } = useProject();
  const scripts = project.scripts ?? [];

  return (
    <Section
      title="Action groups"
      hint="Reusable action lists. Add a “Run action group” action anywhere to reuse doors, recipes or common dialogue beats."
      actions={<Badge>{scripts.length}</Badge>}
    >
      {scripts.length === 0 && <p className="muted small">No action groups yet.</p>}
      {scripts.map((script) => (
        <div className="script-card" key={script.id}>
          <div className="script-head">
            <TextInput
              value={script.name}
              aria-label="Action group name"
              onChange={(event) =>
                update(
                  (p) => {
                    const target = p.scripts?.find((item) => item.id === script.id);
                    if (target) target.name = event.target.value;
                  },
                  { coalesce: `script-name-${script.id}` },
                )
              }
            />
            <button
              className="tiny-btn danger"
              title="Delete action group"
              onClick={() => {
                if (!window.confirm(`Delete the action group “${script.name}”?`)) return;
                update((p) => {
                  p.scripts = (p.scripts ?? []).filter((item) => item.id !== script.id);
                });
                toast('Action group deleted', 'info');
              }}
            >
              ✕
            </button>
          </div>
          <ActionListEditor
            actions={script.actions}
            onChange={(actions) =>
              update((p) => {
                const target = p.scripts?.find((item) => item.id === script.id);
                if (target) target.actions = actions;
              })
            }
            project={project}
          />
        </div>
      ))}
      <Button
        size="sm"
        onClick={() =>
          update((p) => {
            p.scripts = [...(p.scripts ?? []), newScriptGroup(`Action group ${(p.scripts?.length ?? 0) + 1}`)];
          })
        }
      >
        + Add action group
      </Button>
    </Section>
  );
}
