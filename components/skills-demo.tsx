"use client";
import { useMemo, useState } from "react";
import { data, LOOP_FROM, LOOP_SKILL, LOOP_TO, type HistoryEntry, type Skill } from "@/lib/data";
import { diffLines, diffStats } from "@/lib/diff";
import { grade, gateFor, pctText, type Grade } from "@/lib/skills";
import { useLocalState } from "@/lib/visitor-state";
import { Badge, Card, Pre } from "@/components/ui";

type LoopState = { evalsRun: boolean; published: boolean };
const INITIAL: LoopState = { evalsRun: false, published: false };

// SAMPLE feedback. Each item maps to the eval check written for it.
const FEEDBACK = [
  { who: "Prior Authorization coordinator", dept: "Prior Authorization", date: "2026-12-04", text: "Three letters came back from Blue Ridge this month because the payer's medical policy number was not cited.", check: "policy_ref" },
  { who: "Orthopedics nurse", dept: "Orthopedics", date: "2026-12-08", text: "Reviewers want each ICD-10 code tied to a reason. Our letters list the code and move on.", check: "icd_justified" },
  { who: "Cardiology MA", dept: "Cardiology", date: "2026-12-09", text: "Commonwealth asks how many weeks of conservative treatment were tried. The draft says 'a course of PT'.", check: "conservative_weeks" },
  { who: "Ordering provider", dept: "Dermatology", date: "2026-12-11", text: "The drafts are too long to review between patients. Keep them to one page.", check: "length" },
];

function currentVersion(skill: Skill, published: boolean) {
  return skill.name === LOOP_SKILL && !published ? LOOP_FROM : skill.meta.version;
}
function historyFor(skill: Skill, published: boolean): HistoryEntry[] {
  return skill.name === LOOP_SKILL && !published ? skill.meta.history.filter((h) => h.version !== LOOP_TO) : skill.meta.history;
}

export function SkillsDemo() {
  const [state, setState] = useLocalState<LoopState>("clinic-demo-skill-loop", INITIAL);
  const [selected, setSelected] = useState<string>(LOOP_SKILL);
  const [step, setStep] = useState(1);
  const [caseId, setCaseId] = useState("pa-01");

  const loopSkill = data.skills.find((s) => s.name === LOOP_SKILL)!;
  const before = useMemo(() => grade(loopSkill, LOOP_FROM)!, [loopSkill]);
  const after = useMemo(() => grade(loopSkill, LOOP_TO)!, [loopSkill]);
  const gateResult = gateFor(loopSkill, after, before);
  const diff = useMemo(() => diffLines(loopSkill.previous[LOOP_FROM], loopSkill.skillMd), [loopSkill]);
  const stats = diffStats(diff);
  const sel = data.skills.find((s) => s.name === selected)!;

  const runEvals = () => {
    setState((s) => ({ ...s, evalsRun: true }));
    setStep(3);
  };
  const publish = () => {
    setState((s) => ({ ...s, published: true }));
    setStep(4);
  };
  const reset = () => {
    setState(INITIAL);
    setStep(1);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 xl:grid-cols-[1.75fr_1fr]">
        <Card title="Skills catalog" aside={<span className="text-xs text-muted">Click a row for SKILL.md and history</span>} testId="catalog">
          <div className="overflow-x-auto -m-4">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted bg-panel">
                <tr>
                  <th className="px-4 py-2 font-medium">Skill</th>
                  <th className="px-3 py-2 font-medium">Owner</th>
                  <th className="px-3 py-2 font-medium">Version</th>
                  <th className="px-3 py-2 font-medium">Evals</th>
                  <th className="px-3 py-2 font-medium">Used by</th>
                  <th className="px-3 py-2 font-medium">Last change</th>
                </tr>
              </thead>
              <tbody>
                {data.skills.map((s) => {
                  const v = currentVersion(s, state.published);
                  const g = grade(s, v);
                  const last = historyFor(s, state.published)[0];
                  const openPr = s.name === LOOP_SKILL && !state.published;
                  const passOk = g ? g.passRate >= s.meta.eval_gate : false;
                  return (
                    <tr
                      key={s.name}
                      data-testid={`skill-row-${s.name}`}
                      onClick={() => setSelected(s.name)}
                      className={`border-t border-line cursor-pointer ${selected === s.name ? "bg-brand-soft/60" : "hover:bg-panel"}`}
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-medium whitespace-nowrap">{s.meta.title}</div>
                        <div className="mono text-[11px] text-muted whitespace-nowrap">{s.name}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{s.meta.owner}</td>
                      <td className="px-3 py-2.5">
                        <span className="mono" data-testid={`version-${s.name}`}>v{v}</span>
                        {openPr && <div><Badge tone="warn">PR #41: v{LOOP_TO}</Badge></div>}
                      </td>
                      <td className="px-3 py-2.5" data-testid={`evals-${s.name}`}>
                        {g ? (
                          <>
                            <Badge tone={passOk ? "good" : "bad"}>{g.passed}/{g.total} · {pctText(g.passRate)}</Badge>
                            {openPr && <div className="text-[11px] text-muted mt-0.5 whitespace-nowrap">vs. checks added in PR #41</div>}
                          </>
                        ) : <span className="text-muted">-</span>}
                      </td>
                      <td className="px-3 py-2.5 text-muted whitespace-nowrap">{s.meta.used_by.length} {s.meta.used_by.length === 1 ? "dept" : "depts"}</td>
                      <td className="px-3 py-2.5 text-muted text-[13px] whitespace-nowrap">{last.date}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title={<span>{sel.meta.title} <span className="mono text-muted font-normal">v{currentVersion(sel, state.published)}</span></span>} testId="skill-detail">
          <p className="text-sm text-muted">{sel.description}</p>
          <div className="mt-3 text-xs text-muted">Used by: {sel.meta.used_by.join(", ")} · Gate: {pctText(sel.meta.eval_gate)} of cases</div>
          <h3 className="mt-4 mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">Change history</h3>
          <ol className="space-y-2" data-testid="history">
            {historyFor(sel, state.published).map((h) => (
              <li key={h.version} className="text-sm border-l-2 border-line pl-3">
                <div><span className="mono font-medium">v{h.version}</span> <span className="text-muted">· {h.date} · {h.by}</span></div>
                <div>{h.change}</div>
                <div className="text-xs text-muted">Why: {h.source}</div>
              </li>
            ))}
          </ol>
          <details className="mt-3">
            <summary className="text-sm text-brand cursor-pointer">SKILL.md</summary>
            <Pre className="mt-2 max-h-72 overflow-auto">{sel.name === LOOP_SKILL && !state.published ? sel.previous[LOOP_FROM] : sel.skillMd}</Pre>
          </details>
        </Card>
      </div>

      <Card
        title={<span>Improvement loop · <span className="mono">prior-auth-letter</span> v{LOOP_FROM} → v{LOOP_TO}</span>}
        aside={<button onClick={reset} className="text-xs text-muted underline" data-testid="reset-loop">Reset replay</button>}
        testId="loop"
      >
        <ol className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4" data-testid="stepper">
          {["Staff feedback", "Proposed SKILL.md edit", "Evals on example cases", "Publish to departments"].map((label, i) => {
            const n = i + 1;
            const done = (n === 3 && state.evalsRun) || (n === 4 && state.published) || n < step;
            return (
              <li key={label}>
                <button
                  onClick={() => setStep(n)}
                  data-testid={`step-${n}`}
                  className={`w-full text-left rounded-lg border px-3 py-2 text-sm ${step === n ? "border-brand bg-brand-soft" : "border-line bg-white hover:bg-panel"}`}
                >
                  <span className={`inline-grid place-items-center size-5 rounded-full text-[11px] mr-2 ${done ? "bg-good text-white" : "bg-panel text-muted border border-line"}`}>{done ? "✓" : n}</span>
                  {label}
                </button>
              </li>
            );
          })}
        </ol>

        {step === 1 && (
          <div data-testid="step-feedback">
            <p className="text-sm text-muted mb-3">Sample feedback collected from staff in the two weeks after v{LOOP_FROM}. Each item becomes an eval check first, so the fix is measured, not assumed.</p>
            <div className="grid gap-3 md:grid-cols-2">
              {FEEDBACK.map((f) => {
                const chk = loopSkill.suite.checks.find((c) => c.id === f.check)!;
                return (
                  <div key={f.check} className="rounded-lg border border-line p-3">
                    <div className="text-xs text-muted">{f.who} · {f.dept} · {f.date}</div>
                    <p className="mt-1 text-sm">“{f.text}”</p>
                    <div className="mt-2 text-xs"><Badge tone="brand">new check</Badge> <span className="mono">{chk.id}</span>: {chk.label}</div>
                  </div>
                );
              })}
            </div>
            <button onClick={() => setStep(2)} className="mt-4 rounded-lg bg-brand text-white px-4 py-2 text-sm font-medium" data-testid="to-diff">See the proposed edit</button>
          </div>
        )}

        {step === 2 && (
          <div data-testid="step-diff" className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm mb-3">
              <Badge tone="warn">PR #41 · open</Badge>
              <span className="mono">skills/prior-auth-letter/SKILL.md</span>
              <span className="text-good">+{stats.added}</span>
              <span className="text-bad">−{stats.removed}</span>
              <span className="text-muted">· author: Prior Auth lead · reviewers: Compliance, Platform</span>
            </div>
            <div className="rounded-lg border border-line overflow-x-auto mono text-[12.5px] leading-relaxed" data-testid="diff">
              {diff.map((l, i) => (
                <div
                  key={i}
                  className={`px-3 whitespace-pre-wrap ${l.kind === "add" ? "bg-good-soft text-[#0b5a43]" : l.kind === "del" ? "bg-bad-soft text-bad line-through decoration-1" : "text-muted"}`}
                  data-kind={l.kind}
                >
                  <span className="select-none inline-block w-4">{l.kind === "add" ? "+" : l.kind === "del" ? "−" : " "}</span>
                  {l.text || " "}
                </div>
              ))}
            </div>
            <button onClick={runEvals} className="mt-4 rounded-lg bg-brand text-white px-4 py-2 text-sm font-medium" data-testid="run-evals">Run evals on 8 cases</button>
          </div>
        )}

        {step === 3 && (
          <EvalStep
            ran={state.evalsRun}
            onRun={runEvals}
            before={before}
            after={after}
            gate={gateResult}
            skill={loopSkill}
            caseId={caseId}
            setCaseId={setCaseId}
            onPublish={publish}
            published={state.published}
          />
        )}

        {step === 4 && (
          <div data-testid="step-publish">
            {!state.published ? (
              <div className="text-sm">
                <p className="text-muted">{state.evalsRun ? "Evals passed the gate. Merging the PR publishes the new version." : "Run the evals first: the merge button stays locked until the gate passes."}</p>
                <button
                  onClick={publish}
                  disabled={!state.evalsRun || !gateResult.ok}
                  className="mt-3 rounded-lg bg-brand text-white px-4 py-2 text-sm font-medium disabled:opacity-40"
                  data-testid="publish"
                >
                  Merge PR #41 and publish v{LOOP_TO}
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2 text-sm" data-testid="published-banner">
                  <Badge tone="good">Published</Badge>
                  <span>prior-auth-letter v{LOOP_TO} is the version every department loads from its next session.</span>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" data-testid="rollout">
                  {loopSkill.meta.used_by.map((d) => (
                    <div key={d} className="rounded-lg border border-line px-3 py-2 text-sm flex items-center justify-between">
                      <span>{d}</span>
                      <span className="mono text-good">v{LOOP_TO}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted">
                  Replayed in your browser only (localStorage). In the repo this is a merge to main plus a plugin version bump; Claude Code picks it up on <code className="mono">/plugin update</code> or at the next start.
                </p>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

function EvalStep(props: {
  ran: boolean; onRun: () => void; before: Grade; after: Grade; gate: { ok: boolean; reasons: string[] };
  skill: Skill; caseId: string; setCaseId: (id: string) => void; onPublish: () => void; published: boolean;
}) {
  const { ran, onRun, before, after, gate, skill, caseId, setCaseId, onPublish, published } = props;
  if (!ran) {
    return (
      <div className="text-sm">
        <p className="text-muted">Evals have not run in this replay yet.</p>
        <button onClick={onRun} className="mt-3 rounded-lg bg-brand text-white px-4 py-2 text-sm font-medium" data-testid="run-evals">Run evals on 8 cases</button>
      </div>
    );
  }
  const recB = skill.outputs[before.version];
  const recA = skill.outputs[after.version];
  const cb = before.cases.find((c) => c.id === caseId)!;
  const ca = after.cases.find((c) => c.id === caseId)!;
  return (
    <div data-testid="step-evals">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-line p-3">
          <div className="text-xs text-muted">v{before.version} (published)</div>
          <div className="text-2xl font-semibold" data-testid="pass-before">{pctText(before.passRate)}</div>
          <div className="text-xs text-muted">{before.passed}/{before.total} cases pass all checks</div>
        </div>
        <div className="rounded-lg border border-line p-3">
          <div className="text-xs text-muted">v{after.version} (PR #41)</div>
          <div className="text-2xl font-semibold text-good" data-testid="pass-after">{pctText(after.passRate)}</div>
          <div className="text-xs text-muted">{after.passed}/{after.total} cases pass all checks</div>
        </div>
        <div className={`rounded-lg border p-3 ${gate.ok ? "border-[#bfe5d4] bg-good-soft" : "border-[#f6c9c4] bg-bad-soft"}`} data-testid="gate">
          <div className="text-xs text-muted">Gate: ≥ {pctText(skill.meta.eval_gate)} and no regression</div>
          <div className={`text-lg font-semibold ${gate.ok ? "text-good" : "text-bad"}`}>{gate.ok ? "Passed" : "Failed"}</div>
          {gate.reasons.map((r) => <div key={r} className="text-xs text-bad">{r}</div>)}
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1.35fr]">
        <div>
          <table className="w-full text-sm" data-testid="eval-table">
            <thead className="text-left text-xs text-muted">
              <tr><th className="py-1.5 font-medium">Case</th><th className="py-1.5 font-medium text-center">v{before.version}</th><th className="py-1.5 font-medium text-center">v{after.version}</th></tr>
            </thead>
            <tbody>
              {after.cases.map((c, i) => (
                <tr key={c.id} onClick={() => setCaseId(c.id)} className={`border-t border-line cursor-pointer ${caseId === c.id ? "bg-brand-soft/60" : "hover:bg-panel"}`} data-testid={`eval-case-${c.id}`}>
                  <td className="py-1.5 pr-2"><span className="mono text-xs text-muted">{c.id}</span> {c.title}</td>
                  <td className="py-1.5 text-center">{before.cases[i].pass ? <Badge tone="good">pass</Badge> : <Badge tone="bad">fail</Badge>}</td>
                  <td className="py-1.5 text-center">{c.pass ? <Badge tone="good">pass</Badge> : <Badge tone="bad">fail</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3 className="mt-4 mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">By check <span className="normal-case font-normal tracking-normal">(top bar v{before.version}, bottom bar v{after.version})</span></h3>
          <div className="space-y-1.5" data-testid="by-check">
            {after.byCheck.map((chk, i) => (
              <div key={chk.id} className="text-[13px]">
                <div className="flex justify-between"><span>{chk.label}</span><span className="mono text-muted">{before.byCheck[i].passed}/{chk.total} → {chk.passed}/{chk.total}</span></div>
                <div className="mt-0.5 space-y-0.5" aria-hidden>
                  <div className="h-1 rounded bg-panel overflow-hidden"><div className="h-full bg-[#e8a39b]" style={{ width: `${(before.byCheck[i].passed / chk.total) * 100}%` }} /></div>
                  <div className="h-1 rounded bg-panel overflow-hidden"><div className="h-full bg-good" style={{ width: `${(chk.passed / chk.total) * 100}%` }} /></div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs text-muted mb-2">Case input (synthetic, de-identified): {skill.suite.cases.find((c) => c.id === caseId)?.input}</div>
          <div className="grid gap-3 md:grid-cols-2">
            {[{ g: cb, rec: recB, v: before.version }, { g: ca, rec: recA, v: after.version }].map(({ g, rec, v }) => (
              <div key={v} data-testid={`output-v${v}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold">v{v} output</span>
                  {g.pass ? <Badge tone="good">all checks pass</Badge> : <Badge tone="bad">{g.checks.filter((x) => !x.pass).length} failing</Badge>}
                </div>
                <ul className="mb-2 space-y-0.5">
                  {g.checks.filter((x) => !x.pass).map((x) => (
                    <li key={x.id} className="text-[12px] text-bad">✕ {x.label}{x.detail ? ` (${x.detail})` : ""}</li>
                  ))}
                </ul>
                <Pre className="max-h-80 overflow-auto text-[11.5px]">{rec.outputs[caseId]}</Pre>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11.5px] text-muted">
            Outputs generated by {recA.model} through the Claude Agent SDK with each SKILL.md version as the system prompt, recorded {recA.recorded_at.slice(0, 10)} (evals/record-outputs.ts). Grading is the deterministic runner in evals/lib/runner.mjs, the same one CI runs, executing here in your browser.
          </p>
        </div>
      </div>
      {!published && (
        <button onClick={onPublish} disabled={!gate.ok} className="mt-4 rounded-lg bg-brand text-white px-4 py-2 text-sm font-medium disabled:opacity-40" data-testid="publish">
          Merge PR #41 and publish v{LOOP_TO}
        </button>
      )}
    </div>
  );
}
