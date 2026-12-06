"use client";

import MassDeductionMaker from "./MassDeductionMaker";

/**
 * The detective-focused entry point into the mass-deduction engine. It opens
 * the book maker with a single-case Blackwood preset, while every other
 * setting remains available for building multi-case books.
 */
export default function DetectivePuzzleMaker() {
  return <MassDeductionMaker initialPreset="detective" />;
}
