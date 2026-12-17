import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { runCheck, gradeVersion, gate } from "@/evals/lib/runner.mjs";

const json = (p: string) => JSON.parse(readFileSync(p, "utf8"));

describe("runCheck", () => {
  it("regex / not_regex / regex_all", () => {
    expect(runCheck({ type: "regex", pattern: "CPT \\d{5}" }, "MRI (CPT 73721)").pass).toBe(true);
    expect(runCheck({ type: "not_regex", pattern: "guaranteed", flags: "i" }, "Payment GUARANTEED").pass).toBe(false);
    const r = runCheck({ type: "regex_all", patterns: ["## A", "## B"] }, "## A only");
    expect(r.pass).toBe(false);
    expect(r.detail).toContain("## B");
  });
  it("max_words counts words", () => {
    expect(runCheck({ type: "max_words", max: 3 }, "one two three").pass).toBe(true);
    expect(runCheck({ type: "max_words", max: 3 }, "one two three four")).toEqual({ pass: false, detail: "4 words" });
  });
  it("no_phi uses the PHI guard; a bare date is fine", () => {
    expect(runCheck({ type: "no_phi" }, "Letter for [PATIENT], dated 2026-12-17").pass).toBe(true);
    const r = runCheck({ type: "no_phi" }, "Letter for Maria Lopez, MRN 00482913");
    expect(r.pass).toBe(false);
    expect(r.detail).toMatch(/NAME|MRN/);
  });
  it("expect_verdict compares to the case's expected verdict", () => {
    expect(runCheck({ type: "expect_verdict" }, "**Verdict: REVIEW**\n- x", { expected_verdict: "REVIEW" }).pass).toBe(true);
    expect(runCheck({ type: "expect_verdict" }, "Verdict: READY", { expected_verdict: "REVIEW" }).pass).toBe(false);
  });
  it("throws on an unknown check type instead of passing silently", () => {
    expect(() => runCheck({ type: "nope" }, "x")).toThrow(/Unknown check type/);
  });
});

describe("gradeVersion + gate", () => {
  const suite = {
    checks: [{ id: "a", label: "has A", type: "regex", pattern: "A" }],
    cases: [{ id: "c1", title: "one" }, { id: "c2", title: "two" }],
  };
  it("a case passes only if every check passes; missing output fails", () => {
    const g = gradeVersion(suite, { version: "2", outputs: { c1: "A" } });
    expect(g.passed).toBe(1);
    expect(g.passRate).toBe(0.5);
    expect(g.cases[1].checks[0].detail).toBe("no recorded output");
  });
  it("gate enforces the floor and blocks regressions", () => {
    const good = gradeVersion(suite, { version: "2", outputs: { c1: "A", c2: "A" } });
    const half = gradeVersion(suite, { version: "3", outputs: { c1: "A", c2: "B" } });
    expect(gate({ candidate: good, baseline: half, minPassRate: 0.9 }).ok).toBe(true);
    const bad = gate({ candidate: half, baseline: good, minPassRate: 0.4 });
    expect(bad.ok).toBe(false);
    expect(bad.reasons.join(" ")).toMatch(/fell from 100% to 50%/);
    expect(gate({ candidate: half, baseline: undefined, minPassRate: 0.9 }).reasons[0]).toMatch(/below the 90% floor/);
  });
});

describe("the repo's own suites", () => {
  const skills = readdirSync("skills").filter((s) => existsSync(`skills/${s}/SKILL.md`));
  it.each(skills)("%s: current version has recorded outputs for every case and meets its gate", (skill) => {
    const meta = json(`skills/${skill}/meta.json`);
    const suite = json(`evals/${skill}/cases.json`);
    const rec = json(`evals/${skill}/outputs/v${meta.version}.json`);
    for (const c of suite.cases) expect(rec.outputs[c.id], c.id).toBeTypeOf("string");
    expect(gradeVersion(suite, rec).passRate).toBeGreaterThanOrEqual(meta.eval_gate);
  });
  it("prior-auth-letter: v1.3 fails the checks written from staff feedback, v1.4 passes them", () => {
    const suite = json("evals/prior-auth-letter/cases.json");
    const v13 = gradeVersion(suite, json("evals/prior-auth-letter/outputs/v1.3.json"));
    const v14 = gradeVersion(suite, json("evals/prior-auth-letter/outputs/v1.4.json"));
    expect(v14.passRate).toBeGreaterThan(v13.passRate);
    expect(v14.byCheck.find((c: { id: string }) => c.id === "policy_ref")?.passed).toBe(8);
  });
});
