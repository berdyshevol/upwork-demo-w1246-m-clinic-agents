import { gradeVersion, gate } from "@/evals/lib/runner.mjs";
import type { Skill } from "./data";

export type Grade = ReturnType<typeof gradeVersion>;

/** Grade a recorded version of a skill with the same runner CI uses. */
export function grade(skill: Skill, version: string): Grade | null {
  const rec = skill.outputs[version];
  return rec ? gradeVersion(skill.suite, rec) : null;
}

export function gateFor(skill: Skill, candidate: Grade, baseline: Grade | null) {
  return gate({ candidate, baseline: baseline ?? undefined, minPassRate: skill.meta.eval_gate });
}

export const pctText = (x: number) => `${Math.round(x * 100)}%`;
