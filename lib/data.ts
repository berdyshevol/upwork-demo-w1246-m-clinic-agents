import raw from "./generated/plugin-data.json";

export type HistoryEntry = { version: string; date: string; by: string; change: string; source: string };
export type SkillMeta = {
  skill: string; title: string; version: string; owner: string; eval_gate: number;
  used_by: string[]; history: HistoryEntry[];
};
export type EvalCheck = { id: string; label: string; type: string; [k: string]: unknown };
export type EvalCase = { id: string; title: string; input?: string; input_file?: string; expected_verdict?: string };
export type Suite = { skill: string; note: string; checks: EvalCheck[]; cases: EvalCase[] };
export type Recorded = {
  skill: string; version: string; model: string; recorded_at: string; generator: string;
  skill_file: string; cost_usd_estimate: number; input_guard: Record<string, string>; outputs: Record<string, string>;
};
export type Skill = {
  name: string; description: string; skillMd: string; meta: SkillMeta; suite: Suite;
  outputs: Record<string, Recorded>; previous: Record<string, string>;
};
export type RunEvent = { t_ms: number; kind: string; [k: string]: unknown };
export type Run = {
  run_id: string; agent: string; schedule_date: string; started_at: string; trigger: string; drill?: string;
  sdk: string; model: string; claude_code_version: string; subtype: string; num_turns: number;
  duration_ms: number; total_cost_usd: number; final_reply?: string; skills_used: string[];
  tool_calls: { name: string; input_preview: string }[]; phi_guard_events: number;
  output: { channel: string; delivery: string; markdown: string; final_phi_check: string } | null;
  events: RunEvent[];
};
export type Appointment = Record<string, unknown> & { time: string; department: string; provider: string; visit_type: string; pt_ref: string };

type Data = {
  plugin: Record<string, unknown>; marketplace: Record<string, unknown>; hooksJson: string; workflowYml: string;
  skills: Skill[]; runs: Run[];
  schedule: { date: string; raw: Appointment[]; deidentified: Appointment[]; guardEvents: { pt_ref: string; decision: string; counts: Record<string, number> }[] };
};

export const data = raw as unknown as Data;
export const REPO_URL = "https://github.com/berdyshevol/upwork-demo-w1246-m-clinic-agents";
export const PORTFOLIO_URL = "https://oleg-berdyshev.vercel.app";
export const LOOP_SKILL = "prior-auth-letter";
export const LOOP_FROM = "1.3";
export const LOOP_TO = "1.4";
