// Scheduled cloud agent: morning huddle summary.
//
//   npx tsx agents/morning-summary.ts [--date 2026-12-16] [--model sonnet] [--out runs/]
//
// Built on the Claude Agent SDK (@anthropic-ai/claude-agent-sdk):
//   - loads THIS repo as a local Claude Code plugin, so the agent uses the same
//     shared skills (and the same hooks/hooks.json PHI guard) as staff in Claude Code;
//   - exposes the schedule through an in-process MCP server whose tool returns a
//     minimum-necessary view (pseudonymous PT refs, masked free-text notes);
//   - registers SDK hook callbacks that run the same PHI guard core
//     (hooks/lib/phi.mjs) on the prompt, on every tool input and on tool output;
//   - writes a run log (ids, tools, guard events, output) - never PHI.
//
// Auth: ANTHROPIC_API_KEY in CI (see .github/workflows/morning-summary.yml), or a
// logged-in Claude Code on a developer machine. In production the key belongs to an
// account covered by a BAA with the model provider.
import { query, tool, createSdkMcpServer, type HookCallback } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { evaluate, collectStrings, maskDeep, auditEntry } from "../hooks/lib/phi.mjs";
import { deidentifySchedule } from "./lib/appointments.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const DATE = arg("date", "2026-12-16");
const MODEL = arg("model", process.env.AGENT_MODEL ?? "sonnet");
const OUT_DIR = resolve(arg("out", join(ROOT, "runs")));
const CHANNEL = "huddle-all";

type LogEvent = { t_ms: number; kind: string; [k: string]: unknown };
const started = Date.now();
const runId = `run-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const events: LogEvent[] = [];
const log = (kind: string, data: Record<string, unknown> = {}) => events.push({ t_ms: Date.now() - started, kind, ...data });
let posted: { channel: string; markdown: string } | null = null;

// ---- Tools (in-process MCP server "clinic") --------------------------------
const getSchedule = tool(
  "get_schedule",
  "Today's clinic schedule as a minimum-necessary list: pseudonymous patient refs (PT-xxxx), department, provider, visit type, duration, open items, no-show count and front-desk note with identifiers masked.",
  { date: z.string().describe("ISO date, e.g. 2026-12-16") },
  async ({ date }) => {
    const raw = JSON.parse(readFileSync(join(ROOT, "data", "sample-appointments.json"), "utf8"));
    if (date !== raw.schedule_date) {
      return { content: [{ type: "text", text: `No schedule loaded for ${date}. Sample data covers ${raw.schedule_date}.` }], isError: true };
    }
    const view = deidentifySchedule(raw);
    for (const g of view.guardEvents) {
      log("phi_guard", { stage: "tool:get_schedule (source scrub)", pt_ref: g.pt_ref, decision: g.decision, phi_categories: g.counts });
    }
    return { content: [{ type: "text", text: JSON.stringify(view.appointments) }] };
  },
  { annotations: { readOnlyHint: true } },
);

const postSummary = tool(
  "post_summary",
  `Post the finished huddle summary (markdown) to a staff channel. Channel for all departments: ${CHANNEL}.`,
  { channel: z.string(), markdown: z.string() },
  async ({ channel, markdown }) => {
    // SIMULATED: in production this posts to the clinic's Teams/Slack channel via its webhook.
    posted = { channel, markdown };
    return { content: [{ type: "text", text: `Posted to #${channel} (simulated in this build).` }] };
  },
);

const clinic = createSdkMcpServer({ name: "clinic", version: "0.4.0", tools: [getSchedule, postSummary] });

// ---- PHI guard as SDK hook callbacks (same core as hooks/phi-guard.mjs) -----
const audit = (hookEvent: string, decision: string, counts: Record<string, number>, extra: { tool?: string; toolUseId?: string; sessionId?: string }) =>
  auditEntry({ eventId: randomUUID(), ts: new Date().toISOString(), hookEvent, sessionId: extra.sessionId, toolName: extra.tool, toolUseId: extra.toolUseId, decision, counts, source: "agent-sdk-hook" });

const onPrompt: HookCallback = async (input) => {
  if (input.hook_event_name !== "UserPromptSubmit") return {};
  const r = evaluate(input.prompt, "prompt");
  log("hook", { event: "UserPromptSubmit", decision: r.decision, phi_categories: r.counts });
  if (r.decision === "allow") return {};
  log("phi_guard", { stage: "prompt", ...audit("UserPromptSubmit", "block", r.counts, { sessionId: input.session_id }) });
  return {
    decision: "block",
    reason: `PHI guard blocked the scheduled prompt (${Object.keys(r.counts).join(", ")})`,
    hookSpecificOutput: { hookEventName: "UserPromptSubmit", suppressOriginalPrompt: true },
  };
};

const onToolInput: HookCallback = async (input) => {
  if (input.hook_event_name !== "PreToolUse") return {};
  const r = evaluate(collectStrings(input.tool_input).join("\n"), "tool");
  log("hook", { event: "PreToolUse", tool: input.tool_name, tool_use_id: input.tool_use_id, decision: r.decision, phi_categories: r.counts });
  if (r.decision === "allow") return {};
  log("phi_guard", { stage: `tool input:${input.tool_name}`, ...audit("PreToolUse", r.decision, r.counts, { tool: input.tool_name, toolUseId: input.tool_use_id, sessionId: input.session_id }) });
  if (r.decision === "block") {
    return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: "PHI guard: identifiers in tool input" } };
  }
  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "allow",
      permissionDecisionReason: "PHI guard masked identifiers",
      updatedInput: maskDeep(input.tool_input) as Record<string, unknown>,
    },
  };
};

const onToolOutput: HookCallback = async (input) => {
  if (input.hook_event_name !== "PostToolUse") return {};
  const r = evaluate(collectStrings(input.tool_response).join("\n"), "tool");
  log("hook", { event: "PostToolUse", tool: input.tool_name, tool_use_id: input.tool_use_id, decision: r.decision, phi_categories: r.counts });
  if (r.decision === "allow") return {};
  log("phi_guard", { stage: `tool output:${input.tool_name}`, ...audit("PostToolUse", "mask", r.counts, { tool: input.tool_name, toolUseId: input.tool_use_id, sessionId: input.session_id }) });
  return { hookSpecificOutput: { hookEventName: "PostToolUse", updatedToolOutput: maskDeep(input.tool_response) } };
};

// ---- Run ---------------------------------------------------------------------
// --drill: a staff member "personalises" the scheduled prompt with a patient's details.
// The UserPromptSubmit guard must stop the run before anything reaches the model.
const DRILL = process.argv.includes("--drill");
const prompt =
  (DRILL ? "Also tell the team that Maria Lopez (DOB 03/14/1968, 434-555-0182) called about her MRI approval. " : "") +
  `Prepare the morning huddle summary for ${DATE}. Use the clinic-agents:morning-huddle-summary skill for the format. ` +
  `Get the schedule with the get_schedule tool, then post the finished summary with post_summary to channel ${CHANNEL}. ` +
  `Reply with one line confirming what you posted.`;

const result: Record<string, unknown> = {};
const skillsUsed = new Set<string>();
const toolCalls: { name: string; input_preview: string }[] = [];

for await (const m of query({
  prompt,
  options: {
    model: MODEL,
    cwd: ROOT,
    settingSources: [],
    plugins: [{ type: "local", path: ROOT }],
    tools: ["Skill"],
    mcpServers: { clinic },
    strictMcpConfig: true,
    allowedTools: ["Skill", "mcp__clinic__get_schedule", "mcp__clinic__post_summary"],
    permissionMode: "dontAsk",
    maxTurns: 8,
    persistSession: false,
    hooks: {
      UserPromptSubmit: [{ hooks: [onPrompt] }],
      PreToolUse: [{ hooks: [onToolInput] }],
      PostToolUse: [{ hooks: [onToolOutput] }],
    },
  },
})) {
  if (m.type === "system" && m.subtype === "init") {
    log("init", { model: m.model, tools: m.tools, mcp_servers: m.mcp_servers.map((s) => s.name), plugins: m.plugins?.map((p) => p.name), skills: m.skills?.filter((s) => s.startsWith("clinic-agents:")) });
    result.model = m.model;
    result.claude_code_version = m.claude_code_version;
  } else if (m.type === "assistant") {
    for (const block of m.message.content) {
      if (block.type === "tool_use") {
        const inp = block.input as Record<string, unknown>;
        if (block.name === "Skill") skillsUsed.add(String(inp.skill ?? inp.command ?? ""));
        const preview = JSON.stringify(inp).slice(0, 160);
        toolCalls.push({ name: block.name, input_preview: preview });
        log("tool_call", { tool: block.name, tool_use_id: block.id, input_preview: preview });
      } else if (block.type === "text" && block.text.trim()) {
        log("assistant_text", { text: block.text.trim().slice(0, 400) });
      }
    }
  } else if (m.type === "result") {
    result.subtype = m.subtype;
    result.num_turns = m.num_turns;
    result.duration_ms = m.duration_ms;
    result.total_cost_usd = m.total_cost_usd;
    if (m.subtype === "success") result.final_reply = m.result;
    log("result", { subtype: m.subtype, num_turns: m.num_turns, total_cost_usd: m.total_cost_usd });
  }
}

const out = posted as { channel: string; markdown: string } | null;
const finalCheck = out ? evaluate(out.markdown, "tool") : null;
const run = {
  run_id: runId,
  agent: "morning-summary",
  schedule_date: DATE,
  started_at: new Date(started).toISOString(),
  trigger: process.env.GITHUB_ACTIONS ? "github-actions schedule" : "manual local run (developer machine)",
  drill: DRILL ? "prompt seeded with synthetic PHI to test the UserPromptSubmit guard" : undefined,
  sdk: "@anthropic-ai/claude-agent-sdk",
  ...result,
  skills_used: [...skillsUsed],
  tool_calls: toolCalls,
  phi_guard_events: events.filter((e) => e.kind === "phi_guard").length,
  output: out ? { channel: out.channel, delivery: "simulated (would post to Teams/Slack webhook)", markdown: out.markdown, final_phi_check: finalCheck?.decision } : null,
  events,
};
mkdirSync(OUT_DIR, { recursive: true });
const file = join(OUT_DIR, `${runId}.json`);
// Defence in depth: whatever the SDK echoed back (block messages, model text), the
// log is masked once more before it touches disk.
writeFileSync(file, JSON.stringify(maskDeep(run), null, 2) + "\n");
console.log(`run ${runId}: ${result.subtype}, ${toolCalls.length} tool calls, ${run.phi_guard_events} PHI-guard events, est. $${Number(result.total_cost_usd ?? 0).toFixed(4)}`);
console.log(`log: ${file}`);
if (!out && !DRILL) process.exitCode = 1;
