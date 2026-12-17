import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { deidentifySchedule } from "@/agents/lib/appointments.mjs";
import { phiFindings } from "@/hooks/lib/phi.mjs";
import { handleHookInput } from "@/hooks/lib/hook-decision.mjs";
import { diffLines, diffStats } from "@/lib/diff";

const raw = JSON.parse(readFileSync("data/sample-appointments.json", "utf8"));

describe("deidentifySchedule (what get_schedule returns to the model)", () => {
  const view = deidentifySchedule(raw);
  const text = JSON.stringify(view.appointments);
  it("drops names, DOB and phone fields entirely", () => {
    for (const a of raw.appointments) {
      expect(text).not.toContain(a.patient_name);
      expect(text).not.toContain(a.dob);
      expect(text).not.toContain(a.phone);
    }
    expect(Object.keys(view.appointments[0])).not.toContain("patient_name");
  });
  it("masks identifiers inside free-text notes and reports each as a guard event", () => {
    expect(phiFindings(text)).toEqual([]);
    expect(view.guardEvents.map((g: { pt_ref: string }) => g.pt_ref).sort()).toEqual(["PT-1488", "PT-4102", "PT-8840", "PT-9063"]);
  });
  it("keeps every appointment, sorted by time", () => {
    expect(view.appointments).toHaveLength(raw.appointments.length);
    const times = view.appointments.map((a: { time: string }) => a.time);
    expect([...times].sort()).toEqual(times);
  });
});

describe("recorded agent runs", () => {
  const runs = readdirSync("runs").map((f) => readFileSync(`runs/${f}`, "utf8"));
  it("contain no PHI from the sample schedule", () => {
    for (const r of runs) {
      for (const a of raw.appointments) {
        expect(r).not.toContain(a.patient_name.split(" ")[1]);
        expect(r).not.toContain(a.phone);
        expect(r).not.toContain(a.dob);
      }
    }
  });
  it("include at least one posted summary that used the shared skill, and one blocked drill", () => {
    const parsed = runs.map((r) => JSON.parse(r));
    expect(parsed.some((r) => r.output && r.skills_used.includes("clinic-agents:morning-huddle-summary"))).toBe(true);
    expect(parsed.some((r) => r.drill && r.output === null)).toBe(true);
  });
});

describe("hook decision (shared by the hook script and the /guard page)", () => {
  it("returns nothing for a clean tool call", () => {
    expect(handleHookInput({ hook_event_name: "PreToolUse", tool_name: "Write", tool_input: { content: "Clinic hours update" } })).toEqual({ output: null, audit: null });
  });
  it("ignores events it is not registered for", () => {
    expect(handleHookInput({ hook_event_name: "Stop" }).output).toBeNull();
  });
});

describe("diffLines", () => {
  it("marks added and removed lines and keeps common ones", () => {
    const d = diffLines("a\nb\nc", "a\nB\nc\nd");
    expect(d.map((l) => `${l.kind}:${l.text}`)).toEqual(["same:a", "del:b", "add:B", "same:c", "add:d"]);
    expect(diffStats(d)).toEqual({ added: 2, removed: 1 });
  });
});
