// Deterministic eval runner: grades recorded skill outputs against the checks in
// evals/<skill>/cases.json. No model call happens here, so it is free to run on
// every pull request. Outputs are produced separately by evals/record-outputs.ts
// (one model call per case per SKILL.md version) and committed with the PR.
import { phiFindings } from "../../hooks/lib/phi.mjs";

/**
 * @param {any} check
 * @param {string} output
 * @param {any} testCase
 * @returns {{pass: boolean, detail?: string}}
 */
export function runCheck(check, output, testCase = {}) {
  const text = String(output ?? "");
  switch (check.type) {
    case "regex":
      return { pass: new RegExp(check.pattern, check.flags ?? "").test(text) };
    case "not_regex":
      return { pass: !new RegExp(check.pattern, check.flags ?? "").test(text) };
    case "regex_all": {
      const missing = check.patterns.filter((p) => !new RegExp(p, check.flags ?? "").test(text));
      return { pass: missing.length === 0, detail: missing.length ? `missing: ${missing.join(", ")}` : undefined };
    }
    case "max_words": {
      const n = text.split(/\s+/).filter(Boolean).length;
      return { pass: n <= check.max, detail: `${n} words` };
    }
    case "no_phi": {
      const found = phiFindings(text);
      return { pass: found.length === 0, detail: found.length ? `PHI: ${[...new Set(found.map((f) => f.category))].join(", ")}` : undefined };
    }
    case "expect_verdict": {
      const m = text.match(/Verdict:?\**:?\s*\**\s*(READY|REVIEW)/);
      return { pass: !!m && m[1] === testCase.expected_verdict, detail: m ? `got ${m[1]}` : "no verdict" };
    }
    default:
      throw new Error(`Unknown check type: ${check.type}`);
  }
}

/**
 * Grade one version of one skill.
 * @param {{checks: any[], cases: any[]}} suite  contents of cases.json
 * @param {{version: string, outputs: Record<string, string>}} recorded  contents of outputs/<version>.json
 */
export function gradeVersion(suite, recorded) {
  const cases = suite.cases.map((c) => {
    const output = recorded.outputs[c.id];
    const checks = suite.checks.map((chk) => {
      if (output === undefined) return { id: chk.id, label: chk.label, pass: false, detail: "no recorded output" };
      return { id: chk.id, label: chk.label, ...runCheck(chk, output, c) };
    });
    return { id: c.id, title: c.title, pass: checks.every((x) => x.pass), checks };
  });
  const passed = cases.filter((c) => c.pass).length;
  const byCheck = suite.checks.map((chk) => ({
    id: chk.id,
    label: chk.label,
    passed: cases.filter((c) => c.checks.find((x) => x.id === chk.id)?.pass).length,
    total: cases.length,
  }));
  return { version: recorded.version, passed, total: cases.length, passRate: cases.length ? passed / cases.length : 0, cases, byCheck };
}

/** Gate used in CI: the candidate must meet the floor and must not regress. */
export function gate({ candidate, baseline, minPassRate }) {
  const reasons = [];
  if (candidate.passRate < minPassRate) reasons.push(`pass rate ${pct(candidate.passRate)} is below the ${pct(minPassRate)} floor`);
  if (baseline && candidate.passRate < baseline.passRate) reasons.push(`pass rate fell from ${pct(baseline.passRate)} to ${pct(candidate.passRate)}`);
  return { ok: reasons.length === 0, reasons };
}

export function pct(x) {
  return `${Math.round(x * 1000) / 10}%`;
}
