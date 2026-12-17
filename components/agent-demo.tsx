"use client";
import { useState } from "react";
import { data, type Run, type RunEvent } from "@/lib/data";
import { Badge, Card, MiniMarkdown, Pre } from "@/components/ui";

const fmtTime = (iso: string) => `${iso.slice(0, 10)} ${iso.slice(11, 19)} UTC`;

function runLabel(r: Run) {
  if (r.drill) return "Guard drill: PHI in prompt";
  return `Scheduled summary · ${r.model.replace(/^claude-/, "")}`;
}

export function AgentDemo() {
  const runs = data.runs;
  const [runId, setRunId] = useState(runs.find((r) => r.output && r.model.includes("sonnet"))?.run_id ?? runs.find((r) => r.output)?.run_id ?? runs[0]?.run_id);
  const [view, setView] = useState<"deid" | "raw">("deid");
  const run = runs.find((r) => r.run_id === runId);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[#f1d9ae] bg-warn-soft px-4 py-2.5 text-sm text-warn" data-testid="runs-label">
        <strong>Recorded local runs, not a live cloud service.</strong> These logs come from running <span className="mono">npx tsx agents/morning-summary.ts</span> on a developer
        machine on {runs[0] ? runs[0].started_at.slice(0, 10) : "-"}, against the synthetic schedule for {data.schedule.date}. This page never calls a model. The GitHub Actions
        cron ships disabled and needs an <span className="mono">ANTHROPIC_API_KEY</span> secret to run.
      </div>

      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <Card title="Agent definition" testId="agent-config">
            <dl className="text-sm space-y-2">
              <Row k="Schedule" v="Weekdays 06:15 ET (GitHub Actions cron, off by default)" />
              <Row k="Runtime" v="@anthropic-ai/claude-agent-sdk, query()" />
              <Row k="Plugin" v="this repo, loaded as a local plugin" />
              <Row k="Skill" v="clinic-agents:morning-huddle-summary" />
              <Row k="Tools" v="Skill, mcp__clinic__get_schedule, mcp__clinic__post_summary. Nothing else: no Bash, no file writes, no web." />
              <Row k="Hooks" v="UserPromptSubmit, PreToolUse, PostToolUse → PHI guard core" />
              <Row k="Permission" v="dontAsk: anything not allow-listed is denied" />
              <Row k="Output" v="#huddle-all (simulated: would post via the chat webhook)" />
            </dl>
          </Card>
          <Card title={`Run history (${runs.length})`} testId="run-list">
            <ul className="-m-2 space-y-1">
              {runs.map((r) => (
                <li key={r.run_id}>
                  <button
                    onClick={() => setRunId(r.run_id)}
                    data-testid="run-item"
                    className={`w-full text-left rounded-lg px-2 py-2 text-sm ${r.run_id === runId ? "bg-brand-soft" : "hover:bg-panel"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{runLabel(r)}</span>
                      {r.output ? <Badge tone="good">posted</Badge> : <Badge tone="bad">blocked</Badge>}
                    </div>
                    <div className="text-xs text-muted mono">{fmtTime(r.started_at)}</div>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {run && (
          <div className="space-y-4 min-w-0">
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-6" data-testid="run-stats">
              <Stat k="Result" v={run.output ? "posted" : "blocked by guard"} />
              <Stat k="Model" v={run.model.replace(/^claude-/, "")} />
              <Stat k="Turns" v={String(run.num_turns)} />
              <Stat k="Tool calls" v={String(run.tool_calls.length)} testId="stat-tools" />
              <Stat k="PHI-guard events" v={String(run.phi_guard_events)} testId="stat-guard" />
              <Stat k="Cost (SDK estimate)" v={`$${run.total_cost_usd.toFixed(4)}`} />
            </div>
            {run.drill && <p className="text-sm text-muted" data-testid="drill-note">Drill: {run.drill}. The guard stopped it before any model call, so the run cost nothing and posted nothing.</p>}

            <div className="grid gap-4 2xl:grid-cols-[1.1fr_1fr]">
              <Card title="Run log" aside={<span className="text-xs text-muted mono">{run.run_id}</span>} testId="run-log">
                <ol className="space-y-1.5 text-[13px]">
                  {run.events.map((e, i) => <EventRow key={i} e={e} />)}
                </ol>
                <p className="mt-3 text-xs text-muted">The log holds ids, tool names, decisions and counts. Before it is written, the whole log goes through the PHI mask once more.</p>
              </Card>
              <Card title={run.output ? `Output posted to #${run.output.channel}` : "Output"} aside={run.output ? <Badge tone="good">final PHI check: {run.output.final_phi_check}</Badge> : undefined} testId="run-output">
                {run.output ? (
                  <>
                    <MiniMarkdown text={run.output.markdown} />
                    <p className="mt-3 text-xs text-muted">Delivery {run.output.delivery}. Skills used: {run.skills_used.join(", ")}.</p>
                  </>
                ) : (
                  <Pre>{run.final_reply ?? "No output."}</Pre>
                )}
              </Card>
            </div>
          </div>
        )}
      </div>

      <Card
        title={`What the get_schedule tool returns (sample schedule, ${data.schedule.date})`}
        aside={
          <div className="flex rounded-lg border border-line p-0.5 text-xs">
            <button onClick={() => setView("deid")} className={`px-2 py-0.5 rounded ${view === "deid" ? "bg-brand text-white" : "text-muted"}`} data-testid="view-deid">What the model sees</button>
            <button onClick={() => setView("raw")} className={`px-2 py-0.5 rounded ${view === "raw" ? "bg-brand text-white" : "text-muted"}`} data-testid="view-raw">Source export (synthetic)</button>
          </div>
        }
        testId="schedule"
      >
        <div className="overflow-x-auto -m-4">
          <table className="w-full text-[13px]">
            <thead className="bg-panel text-left text-xs text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Time</th>
                <th className="px-3 py-2 font-medium">Dept</th>
                <th className="px-3 py-2 font-medium">Provider</th>
                <th className="px-3 py-2 font-medium">Visit</th>
                <th className="px-3 py-2 font-medium">Patient</th>
                <th className="px-3 py-2 font-medium">Open items</th>
                <th className="px-3 py-2 font-medium">Front-desk note</th>
              </tr>
            </thead>
            <tbody data-testid="schedule-rows">
              {(view === "deid" ? data.schedule.deidentified : [...data.schedule.raw].sort((a, b) => a.time.localeCompare(b.time) || a.department.localeCompare(b.department))).map((a, i) => (
                <tr key={i} className="border-t border-line align-top">
                  <td className="px-4 py-1.5 mono">{a.time}</td>
                  <td className="px-3 py-1.5">{a.department}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap">{a.provider}</td>
                  <td className="px-3 py-1.5">{a.visit_type}</td>
                  <td className="px-3 py-1.5 mono whitespace-nowrap">{view === "deid" ? a.pt_ref : `${String(a.patient_name)} · ${String(a.dob)}`}</td>
                  <td className="px-3 py-1.5">{(a.open_items as string[]).join("; ") || <span className="text-muted">-</span>}</td>
                  <td className="px-3 py-1.5 text-muted">{String(a.front_desk_note || "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-6 text-xs text-muted">
          Minimum necessary: names, dates of birth and phone numbers never leave the tool. Free-text notes pass through the PHI guard first ({data.schedule.guardEvents.length} of {data.schedule.raw.length} notes masked).
        </p>
      </Card>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function Stat({ k, v, testId }: { k: string; v: string; testId?: string }) {
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2">
      <div className="text-[11px] text-muted">{k}</div>
      <div className="font-semibold text-[15px] truncate" data-testid={testId}>{v}</div>
    </div>
  );
}

function EventRow({ e }: { e: RunEvent }) {
  const t = <span className="mono text-[11.5px] text-muted w-14 shrink-0 text-right">{(e.t_ms / 1000).toFixed(2)}s</span>;
  let body: React.ReactNode;
  let tone: "neutral" | "good" | "bad" | "warn" | "brand" = "neutral";
  let tag = e.kind;
  switch (e.kind) {
    case "init":
      tag = "init";
      body = <>Session started · {String(e.model)} · tools: {(e.tools as string[]).join(", ")} · {(e.skills as string[]).length} plugin skills loaded</>;
      break;
    case "tool_call":
      tag = "tool";
      tone = "brand";
      body = <><span className="mono">{String(e.tool)}</span> <span className="text-muted mono text-[12px] break-all">{String(e.input_preview).slice(0, 90)}{String(e.input_preview).length > 90 ? "…" : ""}</span></>;
      break;
    case "hook":
      tag = "hook";
      tone = e.decision === "allow" ? "good" : "bad";
      body = <>{String(e.event)}{e.tool ? ` · ${String(e.tool)}` : ""} → {String(e.decision)}</>;
      break;
    case "phi_guard":
      tag = "PHI guard";
      tone = "warn";
      body = <>{String(e.stage)}{e.pt_ref ? ` · ${String(e.pt_ref)}` : ""} · {String(e.decision)} · {Object.entries(e.phi_categories as Record<string, number>).map(([k, v]) => `${k}:${v}`).join(" ")}</>;
      break;
    case "assistant_text":
      tag = "agent";
      body = <span className="text-muted">{String(e.text)}</span>;
      break;
    case "result":
      tag = "result";
      tone = e.subtype === "success" ? "good" : "bad";
      body = <>{String(e.subtype)} · {String(e.num_turns)} turns · ${Number(e.total_cost_usd).toFixed(4)}</>;
      break;
    default:
      body = JSON.stringify(e);
  }
  return (
    <li className="flex gap-2 items-start" data-testid={`event-${e.kind}`}>
      {t}
      <span className="w-[84px] shrink-0"><Badge tone={tone}>{tag}</Badge></span>
      <span className="min-w-0">{body}</span>
    </li>
  );
}
