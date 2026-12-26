"use client";

import { Camera, ChevronRight, Clapperboard, Download, Film, Layers, MonitorPlay } from "lucide-react";

/** The three steps inside the Editor. */
export type EditorStep = "media" | "edit" | "export";

/** The six steps of one video, in order. */
export type WorkflowStepId = "storyboard" | "prompter" | "recorder" | "cuts" | "edit" | "export";

export type WorkflowStep = {
  id: WorkflowStepId;
  number: number;
  label: string;
  hint: string;
  icon: typeof Clapperboard;
};

/** Accent colour for each step: icon colour and a soft tinted background. */
export const STEP_TINTS: Record<WorkflowStepId, { fg: string; bg: string }> = {
  storyboard: { fg: "#5aa9ff", bg: "rgba(90,169,255,0.16)" },
  prompter: { fg: "#a78bfa", bg: "rgba(167,139,250,0.16)" },
  recorder: { fg: "#34d399", bg: "rgba(52,211,153,0.16)" },
  cuts: { fg: "#fbbf24", bg: "rgba(251,191,36,0.16)" },
  edit: { fg: "#38bdf8", bg: "rgba(56,189,248,0.16)" },
  export: { fg: "#f472b6", bg: "rgba(244,114,182,0.16)" },
};

export const WORKFLOW_STEPS: WorkflowStep[] = [
  { id: "storyboard", number: 1, label: "Storyboard", hint: "Plan the story scene by scene.", icon: Clapperboard },
  { id: "prompter", number: 2, label: "Prompter", hint: "Read the script aloud and record your voice.", icon: MonitorPlay },
  { id: "recorder", number: 3, label: "Recorder", hint: "Capture your camera, your screen, or both.", icon: Camera },
  { id: "cuts", number: 4, label: "Cuts", hint: "Trim a long clip to the best parts.", icon: Film },
  { id: "edit", number: 5, label: "Editor", hint: "Arrange clips, titles, looks and sound.", icon: Layers },
  { id: "export", number: 6, label: "Export", hint: "Pick the format and save the video.", icon: Download },
];

/** A compact row of the six steps for the top of every project workspace. */
export function WorkflowBar({
  current,
  onSelect,
  compact = false,
}: {
  current: WorkflowStepId | null;
  onSelect: (step: WorkflowStepId) => void;
  compact?: boolean;
}) {
  return (
    <nav
      aria-label="Video steps"
      className={
        compact
          ? "min-w-0 flex-1 overflow-hidden rounded-lg border border-[#26262a] bg-[#18181b] px-1 py-1"
          : "rounded-2xl border border-[#1c3049] bg-[#0e1c31] px-2 py-2"
      }
    >
      <ol className={`flex items-center overflow-x-auto ${compact ? "gap-0.5" : "gap-1"}`}>
        {WORKFLOW_STEPS.map((step, index) => {
          const Icon = step.icon;
          const active = step.id === current;
          const tint = STEP_TINTS[step.id];
          return (
            <li key={step.id} className="flex shrink-0 items-center gap-1">
              {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#3a567c]" aria-hidden="true" />}
              <button
                type="button"
                onClick={() => onSelect(step.id)}
                aria-current={active ? "step" : undefined}
                aria-label={`Step ${step.number}: ${step.label}`}
                title={step.hint}
                className={`inline-flex items-center whitespace-nowrap rounded-lg font-medium transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d3d8] ${
                  compact ? "gap-1 px-2 py-1 text-[11px]" : "gap-1.5 px-2.5 py-1.5 text-[12px]"
                } ${
                  active
                    ? compact
                      ? "bg-[#2a2a30] text-[#f3f3f5] shadow-[inset_0_-2px_0_#00c2c8]"
                      : "bg-[#142d4d] text-[#f2f7ff] shadow-[inset_0_0_0_1px_#5aa9ff66]"
                    : "text-[#9db4d2] hover:bg-[#102036] hover:text-[#e6effc]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-semibold ${
                    active
                      ? compact
                        ? "bg-[#00c2c8] text-[#061415]"
                        : "bg-[#5aa9ff] text-[#061326]"
                      : "bg-[#152a47] text-[#9db4d2]"
                  }`}
                >
                  {step.number}
                </span>
                <Icon className="h-3.5 w-3.5" style={{ color: active ? tint.fg : undefined }} aria-hidden="true" />
                {step.label}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
