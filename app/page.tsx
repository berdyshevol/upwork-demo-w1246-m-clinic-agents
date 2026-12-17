import Link from "next/link";
import { Badge, Card, Pre } from "@/components/ui";
import { data, REPO_URL } from "@/lib/data";
import { grade, pctText } from "@/lib/skills";

const TREE = `.claude-plugin/
  plugin.json            plugin manifest (name: clinic-agents)
  marketplace.json       lets a department add this repo as a marketplace
skills/<skill>/
  SKILL.md               the instructions Claude Code loads
  meta.json              version, owning department, change history, eval gate
hooks/
  hooks.json             UserPromptSubmit + PreToolUse -> phi-guard.mjs
  phi-guard.mjs          the hook (stdin JSON -> decision JSON, audit line)
  lib/phi.mjs            detection + masking core, shared with the agent and this site
  tests/                 node --test, no dependencies
evals/<skill>/
  cases.json             synthetic cases + deterministic checks
  outputs/v<ver>.json    outputs recorded with the Agent SDK for each SKILL.md version
evals/run-evals.mjs      the gate: min pass rate, no regression
agents/morning-summary.ts  scheduled agent (Claude Agent SDK)
.github/workflows/
  skill-evals.yml        PR gate: hook tests + evals
  morning-summary.yml    weekday cron, off until enabled`;

export default function Home() {
  const skills = data.skills;
  const lastRun = data.runs.find((r) => r.output);
  const loop = skills.find((s) => s.name === "prior-auth-letter")!;
  const before = grade(loop, "1.3")!;
  const after = grade(loop, "1.4")!;
  return (
    <div>
      <section className="pt-10 pb-8 grid gap-8 lg:grid-cols-[1.25fr_1fr] items-start">
        <div>
          <Badge tone="brand">Foundation for a clinic&apos;s internal operating system</Badge>
          <h1 className="mt-3 text-[34px] leading-tight font-semibold tracking-tight">
            Shared agent skills that improve under evals, a PHI guard in front of every prompt, and a scheduled agent on the same rails.
          </h1>
          <p className="mt-4 text-[16px] text-muted leading-relaxed max-w-[720px]">
            The repo behind this page is a working Claude Code plugin. Each department installs it into its own coding agent,
            a skill change goes through a pull request and an eval gate, and the company-run agent uses the same skills and the
            same guard. Everything below runs on synthetic data from a fictional clinic.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/skills" className="rounded-lg bg-brand text-white px-4 py-2 text-sm font-medium hover:opacity-90">Walk through a skill improvement</Link>
            <Link href="/guard" className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:bg-panel">Paste text into the PHI guard</Link>
            <a href={REPO_URL} className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:bg-panel">Read the plugin source</a>
          </div>
        </div>
        <Card title="Install in a department's Claude Code" testId="install-card">
          <Pre>{`/plugin marketplace add berdyshevol/upwork-demo-w1246-m-clinic-agents
/plugin install clinic-agents@clinic-internal`}</Pre>
          <p className="mt-3 text-sm text-muted">
            Skills appear as <code className="mono">clinic-agents:prior-auth-letter</code> and so on; the PHI guard hook is active from the next prompt.
            In production the marketplace is a private repo and the plugin is pinned per release.
          </p>
        </Card>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Link href="/skills" className="group rounded-xl border border-line bg-white p-5 hover:border-brand" data-testid="card-skills">
          <div className="text-xs font-semibold uppercase tracking-wider text-brand">1 · Shared skills</div>
          <div className="mt-2 text-lg font-semibold">{skills.length} skills, each owned by a department</div>
          <p className="mt-2 text-sm text-muted">
            Staff feedback becomes a SKILL.md edit, evals run on example cases, and the new version ships to every department.
            Prior-auth letter: <strong className="text-ink">{pctText(before.passRate)} → {pctText(after.passRate)}</strong> of eval cases after v1.4.
          </p>
        </Link>
        <Link href="/guard" className="group rounded-xl border border-line bg-white p-5 hover:border-brand" data-testid="card-guard">
          <div className="text-xs font-semibold uppercase tracking-wider text-brand">2 · HIPAA guard</div>
          <div className="mt-2 text-lg font-semibold">PHI stopped before it reaches a model</div>
          <p className="mt-2 text-sm text-muted">
            The Claude Code hook checks prompts and tool calls for names, DOB, MRN, phone, email, address, SSN and dates. It blocks or masks, and the audit log keeps ids and counts only.
          </p>
        </Link>
        <Link href="/agent" className="group rounded-xl border border-line bg-white p-5 hover:border-brand" data-testid="card-agent">
          <div className="text-xs font-semibold uppercase tracking-wider text-brand">3 · Scheduled agent</div>
          <div className="mt-2 text-lg font-semibold">Morning huddle summary, Claude Agent SDK</div>
          <p className="mt-2 text-sm text-muted">
            Reads the day&apos;s schedule through a minimum-necessary tool, uses the shared skill, and posts to the team.
            {lastRun && <> Last recorded run: {lastRun.tool_calls.length} tool calls, {lastRun.phi_guard_events} guard events, ${lastRun.total_cost_usd.toFixed(3)}.</>}
          </p>
        </Link>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Card title="How this maps to your scope" testId="scope-map">
          <ul className="space-y-3 text-sm">
            <li>
              <strong>“A shared system each department can safely build on with their own coding agents.”</strong>
              <div className="text-muted">One plugin repo, installed into Claude Code per department. SKILL.md follows the open Agent Skills format, which other coding agents such as Codex can load too, so the instructions live in one place.</div>
            </li>
            <li>
              <strong>“Company-run cloud agents for recurring routines.”</strong>
              <div className="text-muted">agents/morning-summary.ts on the Claude Agent SDK, triggered by a GitHub Actions cron (off by default). Same skills, same PHI guard as staff use.</div>
            </li>
            <li>
              <strong>“Skills that get better over time and are shared across the company.”</strong>
              <div className="text-muted">Feedback → PR with the SKILL.md diff → recorded outputs graded by the eval gate → merge publishes the new version to everyone on the next plugin update.</div>
            </li>
            <li>
              <strong>“All of it HIPAA-safe.”</strong>
              <div className="text-muted">PHI guard on prompts, tool inputs and tool outputs; minimum-necessary tools; audit log without PHI; model access only under a BAA in production.</div>
            </li>
          </ul>
        </Card>
        <Card title="What is in the repo" aside={<a href={REPO_URL} className="text-xs text-brand underline">GitHub</a>}>
          <Pre className="text-[12px]">{TREE}</Pre>
        </Card>
      </section>

      <section className="mt-4">
        <Card title="What is real and what is sample on this site" testId="real-vs-sample">
          <div className="grid gap-4 md:grid-cols-2 text-sm">
            <div>
              <div className="font-semibold text-good mb-1">Real</div>
              <ul className="list-disc pl-5 space-y-1 text-muted">
                <li>The PHI guard on the guard page is the same code as the Claude Code hook, running in your browser.</li>
                <li>Eval scores are computed live by the repo&apos;s eval runner from outputs the model produced for each SKILL.md version (Claude Agent SDK, recorded 2026-12-17).</li>
                <li>Agent run logs come from actual local runs of agents/morning-summary.ts.</li>
                <li>The plugin passes <code className="mono">claude plugin validate</code>.</li>
              </ul>
            </div>
            <div>
              <div className="font-semibold text-warn mb-1">Sample or simulated</div>
              <ul className="list-disc pl-5 space-y-1 text-muted">
                <li>Clinic, patients, payers, staff feedback and PR numbers are synthetic.</li>
                <li>“Publish” on the skills page replays the merge in your browser only.</li>
                <li>Posting the huddle summary to a chat channel is simulated; no message is sent.</li>
                <li>No cloud runs: the cron workflow ships disabled and this site never calls a model.</li>
              </ul>
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
}
