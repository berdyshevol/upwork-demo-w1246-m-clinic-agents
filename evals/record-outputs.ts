// Record a skill's outputs for its eval cases with the Claude Agent SDK.
//
//   npx tsx evals/record-outputs.ts <skill> <version> [path/to/SKILL.md]
//
// One model call per case, SKILL.md body as the system prompt, no tools. Each
// case input passes through the PHI guard first, exactly as the hook would:
// SSN-class input is refused, other identifiers are masked before the call.
// Writes evals/<skill>/outputs/v<version>.json, which the deterministic runner
// (evals/run-evals.mjs) grades. Commit that file with the PR that changes SKILL.md.
import { query } from "@anthropic-ai/claude-agent-sdk";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { evaluate } from "../hooks/lib/phi.mjs";
import { deidentifySchedule } from "../agents/lib/appointments.mjs";

const [skill, version, skillPath = `skills/${skill}/SKILL.md`] = process.argv.slice(2);
if (!skill || !version) {
  console.error("usage: tsx evals/record-outputs.ts <skill> <version> [SKILL.md path]");
  process.exit(1);
}
const MODEL = process.env.EVAL_MODEL ?? "haiku";
const body = readFileSync(skillPath, "utf8").replace(/^---[\s\S]*?---\s*/, "");
const suite = JSON.parse(readFileSync(`evals/${skill}/cases.json`, "utf8"));

const outputs: Record<string, string> = {};
const guard: Record<string, string> = {};
let cost = 0;
let modelId = MODEL;
for (const c of suite.cases) {
  let input: string = c.input_file
    ? JSON.stringify(deidentifySchedule(JSON.parse(readFileSync(c.input_file, "utf8"))).appointments, null, 1)
    : c.input;
  const g = evaluate(input, "tool");
  if (g.decision === "block") throw new Error(`case ${c.id}: input blocked by PHI guard`);
  if (g.decision === "mask") {
    guard[c.id] = `masked ${Object.keys(g.counts).join(", ")} before the model call`;
    input = g.masked;
  }
  const q = query({
    prompt: input,
    options: { model: MODEL, systemPrompt: body, tools: [], maxTurns: 1, settingSources: [], persistSession: false },
  });
  for await (const m of q) {
    if (m.type === "system" && m.subtype === "init") modelId = m.model;
    if (m.type === "result") {
      if (m.subtype !== "success") throw new Error(`case ${c.id}: ${m.subtype}`);
      outputs[c.id] = m.result.trim();
      cost += m.total_cost_usd ?? 0;
    }
  }
  console.log(`${c.id} recorded (${outputs[c.id].split(/\s+/).length} words)`);
}
mkdirSync(join("evals", skill, "outputs"), { recursive: true });
const file = join("evals", skill, "outputs", `v${version}.json`);
writeFileSync(
  file,
  JSON.stringify(
    {
      skill,
      version,
      model: modelId,
      recorded_at: new Date().toISOString(),
      generator: "@anthropic-ai/claude-agent-sdk query(), SKILL.md body as system prompt, no tools",
      skill_file: skillPath,
      cost_usd_estimate: Math.round(cost * 10000) / 10000,
      input_guard: guard,
      outputs,
    },
    null,
    2,
  ) + "\n",
);
console.log(`wrote ${file}, est. cost $${cost.toFixed(4)}`);
