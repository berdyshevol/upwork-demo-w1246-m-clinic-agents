"use client";
import { useMemo, useState } from "react";
import { detectPhi, phiFindings, evaluate, POLICY_VERSION } from "@/hooks/lib/phi.mjs";
import { handleHookInput } from "@/hooks/lib/hook-decision.mjs";
import { useLocalState } from "@/lib/visitor-state";
import { Badge, Card, Pre } from "@/components/ui";

const SAMPLES = [
  {
    id: "referral",
    label: "Referral fax note",
    text: `Referral from Piedmont Family Practice. Patient: Maria Lopez, DOB 03/14/1968, MRN 00482913.
Phone (434) 555-0182, email maria.lopez@example.com. Lives at 1420 Willow Creek Rd, Charlottesville, VA 22901.
Seen on 11/02/2026 for right knee pain, failed 8 weeks of PT. Member ID: XKH448812093.
Please draft the prior-auth letter for MRI right knee (CPT 73721, ICD-10 M17.11).`,
  },
  {
    id: "clean",
    label: "De-identified request",
    text: `Draft the prior-auth letter for [PATIENT]: age band 55-60, right knee osteoarthritis (ICD-10 M17.11),
MRI right knee without contrast (CPT 73721), Blue Ridge Health Plan policy BRH-RAD-114, 8 weeks of PT.`,
  },
  {
    id: "ssn",
    label: "Billing note with SSN",
    text: `Update the billing spreadsheet: guarantor SSN 123-45-6789, claim for CPT 99214 on 12/01/2026.`,
  },
];

type Ctx = "prompt" | "tool";
type AuditRow = Record<string, unknown> & { event_id: string; ts: string; decision: string; hook_event: string };

const CAT_COLORS: Record<string, string> = {
  NAME: "bg-[#fde2e1]", DOB: "bg-[#fde9c8]", DATE: "bg-[#fff3c4]", MRN: "bg-[#e3e1fd]", SSN: "bg-[#f9c9c9]",
  PHONE: "bg-[#d9eefc]", EMAIL: "bg-[#d4f1ee]", ADDRESS: "bg-[#e7f4d6]", MEMBER_ID: "bg-[#efe1f7]",
};

export function GuardDemo() {
  const [text, setText] = useState(SAMPLES[0].text);
  const [ctx, setCtx] = useState<Ctx>("prompt");
  const [audit, setAudit] = useLocalState<AuditRow[]>("clinic-demo-phi-audit", []);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  const result = useMemo(() => evaluate(text, ctx), [text, ctx]);
  const findings = useMemo(() => phiFindings(text), [text]);
  const dateOnly = findings.length === 0 && detectPhi(text).length > 0;

  // Exactly what the Claude Code hook returns for this text, from the hook's own function.
  const hook = useMemo(() => {
    const input =
      ctx === "prompt"
        ? { hook_event_name: "UserPromptSubmit", session_id: "demo-session", prompt: text }
        : { hook_event_name: "PreToolUse", session_id: "demo-session", tool_name: "Write", tool_use_id: "toolu_demo", tool_input: { file_path: "notes/referral.md", content: text } };
    return handleHookInput(input, { now: () => "(set when run)", newId: () => "(set when run)" });
  }, [text, ctx]);

  const runGuard = () => {
    const input =
      ctx === "prompt"
        ? { hook_event_name: "UserPromptSubmit", session_id: "demo-session", prompt: text }
        : { hook_event_name: "PreToolUse", session_id: "demo-session", tool_name: "Write", tool_use_id: `toolu_${Math.random().toString(36).slice(2, 10)}`, tool_input: { file_path: "notes/referral.md", content: text } };
    const { audit: entry } = handleHookInput(input);
    setLastChecked(result.decision);
    if (entry) setAudit((rows) => [entry as AuditRow, ...rows].slice(0, 25));
  };

  const decisionTone = result.decision === "allow" ? "good" : result.decision === "mask" ? "warn" : "bad";
  const decisionLabel = result.decision === "allow" ? "ALLOWED" : result.decision === "mask" ? "MASKED" : "BLOCKED";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <Card
          title="Text going to a coding agent"
          aside={
            <div className="flex gap-1.5">
              {SAMPLES.map((s) => (
                <button key={s.id} onClick={() => setText(s.text)} data-testid={`sample-${s.id}`} className="rounded-md border border-line px-2 py-0.5 text-xs hover:bg-panel">
                  {s.label}
                </button>
              ))}
            </div>
          }
        >
          <label htmlFor="phi-input" className="sr-only">Clinical text</label>
          <textarea
            id="phi-input"
            data-testid="phi-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            className="w-full rounded-lg border border-line p-3 text-sm mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand/40"
            placeholder="Paste clinical text. It stays in your browser."
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <fieldset className="flex rounded-lg border border-line p-0.5 text-sm" data-testid="context">
              <legend className="sr-only">Where the text is going</legend>
              {([
                ["prompt", "Prompt (UserPromptSubmit)"],
                ["tool", "Tool call: Write file (PreToolUse)"],
              ] as const).map(([v, label]) => (
                <label key={v} className={`px-2.5 py-1 rounded-md cursor-pointer ${ctx === v ? "bg-brand text-white" : "text-muted"}`}>
                  <input type="radio" name="ctx" value={v} checked={ctx === v} onChange={() => setCtx(v)} className="sr-only" data-testid={`ctx-${v}`} />
                  {label}
                </label>
              ))}
            </fieldset>
            <button onClick={runGuard} className="rounded-lg bg-brand text-white px-4 py-1.5 text-sm font-medium" data-testid="run-guard">
              Send through the guard
            </button>
            {lastChecked && <span className="text-xs text-muted" data-testid="sent-note">Checked. {lastChecked === "allow" ? "Nothing to log." : "Audit entry added below."}</span>}
          </div>
          <p className="mt-3 text-xs text-muted">
            Runs the repo&apos;s <span className="mono">hooks/lib/phi.mjs</span> and <span className="mono">hooks/lib/hook-decision.mjs</span> in your browser. Nothing is sent anywhere. Policy {POLICY_VERSION}.
          </p>
        </Card>

        <Card title="Guard decision" aside={<Badge tone={decisionTone} testId="decision">{decisionLabel}</Badge>} testId="decision-card">
          <p className="text-sm" data-testid="decision-reason">
            {result.decision === "allow" && (dateOnly ? "Only calendar dates found, with no identifier next to them. A date alone identifies nobody, so the text passes unchanged." : "No patient identifiers found. The prompt goes through unchanged.")}
            {result.decision === "block" && ctx === "prompt" && "Claude Code cannot rewrite a prompt, so a prompt with PHI is blocked and the person gets the masked version to send instead."}
            {result.decision === "block" && ctx === "tool" && "An SSN never leaves the session: the tool call is denied."}
            {result.decision === "mask" && "Identifiers are replaced in the tool input (updatedInput) and the call goes to the normal permission prompt with the masked content."}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5" data-testid="findings">
            {Object.entries(result.counts).map(([cat, n]) => (
              <span key={cat} className={`rounded px-2 py-0.5 text-xs mono ${CAT_COLORS[cat]}`}>{cat} × {n}</span>
            ))}
            {!Object.keys(result.counts).length && <span className="text-xs text-muted">No PHI categories detected.</span>}
          </div>
          <h3 className="mt-4 mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Detected in your text</h3>
          <div className="rounded-lg border border-line p-3 text-[13px] mono leading-relaxed whitespace-pre-wrap" data-testid="highlighted">
            <Highlighted text={text} findings={findings} />
          </div>
          <h3 className="mt-4 mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Masked output</h3>
          <Pre testId="masked">{result.masked}</Pre>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
        <Card title="What Claude Code receives from the hook (stdout)">
          {hook.output ? <Pre testId="hook-output" className="max-h-72 overflow-auto">{JSON.stringify(hook.output, null, 2)}</Pre> : <Pre testId="hook-output">(no output: exit 0, normal flow continues)</Pre>}
          <p className="mt-2 text-xs text-muted">Fields follow the documented hook contract: <span className="mono">decision / reason</span> for UserPromptSubmit, <span className="mono">hookSpecificOutput.permissionDecision / updatedInput</span> for PreToolUse.</p>
        </Card>
        <Card
          title="Audit log (this browser)"
          aside={<button onClick={() => setAudit([])} className="text-xs text-muted underline" data-testid="clear-audit">Clear</button>}
          testId="audit"
        >
          {audit.length === 0 ? (
            <p className="text-sm text-muted" data-testid="audit-empty">No events yet. Send text with PHI through the guard to add one.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]" data-testid="audit-table">
                <thead className="text-left text-muted">
                  <tr><th className="py-1 pr-2 font-medium">Time (UTC)</th><th className="py-1 pr-2 font-medium">Event id</th><th className="py-1 pr-2 font-medium">Hook</th><th className="py-1 pr-2 font-medium">Decision</th><th className="py-1 font-medium">PHI counts</th></tr>
                </thead>
                <tbody>
                  {audit.map((r) => (
                    <tr key={r.event_id} className="border-t border-line align-top" data-testid="audit-row">
                      <td className="py-1 pr-2 mono whitespace-nowrap">{r.ts.slice(11, 19)}</td>
                      <td className="py-1 pr-2 mono">{r.event_id.slice(0, 8)}</td>
                      <td className="py-1 pr-2">{r.hook_event}{r.tool_name ? ` · ${String(r.tool_name)}` : ""}</td>
                      <td className="py-1 pr-2">{r.decision}</td>
                      <td className="py-1 mono">{Object.entries(r.phi_categories as Record<string, number>).map(([k, v]) => `${k}:${v}`).join(" ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <details className="mt-2">
                <summary className="text-xs text-brand cursor-pointer">Latest entry as stored (JSON line)</summary>
                <Pre testId="audit-json" className="mt-1">{JSON.stringify(audit[0])}</Pre>
              </details>
            </div>
          )}
          <p className="mt-2 text-xs text-muted">Each entry holds ids, the decision and counts per category. Never the text, never a value, never a hash of a value. In the plugin the hook appends the same line to <span className="mono">phi-audit.jsonl</span>.</p>
        </Card>
      </div>
    </div>
  );
}

function Highlighted({ text, findings }: { text: string; findings: { category: string; start: number; end: number }[] }) {
  if (!findings.length) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let cur = 0;
  findings.forEach((f, i) => {
    parts.push(text.slice(cur, f.start));
    parts.push(
      <mark key={i} className={`rounded px-0.5 text-ink ${CAT_COLORS[f.category]}`} title={f.category} data-category={f.category}>
        {text.slice(f.start, f.end)}
      </mark>,
    );
    cur = f.end;
  });
  parts.push(text.slice(cur));
  return <>{parts}</>;
}
