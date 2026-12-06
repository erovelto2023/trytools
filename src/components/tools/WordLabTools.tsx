"use client";

import type { ComponentType } from "react";
import WordLabMaker from "./WordLabMaker";
import { WORD_LAB_TOOLS } from "@/lib/wordlab/catalog";

function makeLabTool(lab: string): ComponentType {
  function LabTool() {
    return <WordLabMaker lab={lab} />;
  }
  return LabTool;
}

/** Registry entries for every Word Lab puzzle maker. */
export const wordLabRegistry: Record<string, ComponentType> = Object.fromEntries(
  WORD_LAB_TOOLS.map((tool) => [tool.slug, makeLabTool(tool.labSlug)])
);
