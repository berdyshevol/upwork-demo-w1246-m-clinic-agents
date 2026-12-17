#!/usr/bin/env node
// Usage:
//   node evals/run-evals.mjs                       grade every skill's current version
//   node evals/run-evals.mjs prior-auth-letter     one skill
// Exit 1 if any skill fails its gate (min pass rate from skills/<skill>/meta.json,
// and no regression against the previous published version when it has outputs).
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gradeVersion, gate, pct } from "./lib/runner.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));

const only = process.argv[2];
const skills = readdirSync(join(ROOT, "skills")).filter((s) => existsSync(join(ROOT, "skills", s, "SKILL.md")) && (!only || s === only));
let failed = 0;
for (const skill of skills) {
  const meta = readJson(`skills/${skill}/meta.json`);
  const suite = readJson(`evals/${skill}/cases.json`);
  const curPath = `evals/${skill}/outputs/v${meta.version}.json`;
  if (!existsSync(join(ROOT, curPath))) {
    console.log(`x ${skill} v${meta.version}: no recorded outputs (${curPath}) - run evals/record-outputs.ts`);
    failed++;
    continue;
  }
  const candidate = gradeVersion(suite, readJson(curPath));
  const prev = meta.history.find((h) => h.version !== meta.version);
  const prevPath = prev && `evals/${skill}/outputs/v${prev.version}.json`;
  const baseline = prevPath && existsSync(join(ROOT, prevPath)) ? gradeVersion(suite, readJson(prevPath)) : undefined;
  const g = gate({ candidate, baseline, minPassRate: meta.eval_gate });
  const line = `${skill} v${meta.version}: ${candidate.passed}/${candidate.total} cases (${pct(candidate.passRate)})` +
    (baseline ? `, was ${pct(baseline.passRate)} in v${baseline.version}` : "");
  console.log(`${g.ok ? "ok" : "x "} ${line}`);
  for (const c of candidate.cases.filter((c) => !c.pass)) {
    console.log(`     ${c.id} ${c.title}: ${c.checks.filter((x) => !x.pass).map((x) => x.label + (x.detail ? ` (${x.detail})` : "")).join("; ")}`);
  }
  for (const r of g.reasons) console.log(`     gate: ${r}`);
  if (!g.ok) failed++;
}
process.exit(failed ? 1 : 0);
