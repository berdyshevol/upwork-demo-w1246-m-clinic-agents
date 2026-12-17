# Clinic Agent Platform (demo)

A Claude Code plugin that gives every department of a specialty clinic the same
foundation for its coding agents:

- **Shared skills** (`skills/*/SKILL.md`), each with an owning department, a version, a change history and an eval suite.
- **A PHI guard hook** (`hooks/`) on `UserPromptSubmit` and `PreToolUse`: prompts with patient identifiers are blocked, identifiers in tool calls are masked, an SSN is always blocked, and the audit log keeps ids and counts only.
- **An eval gate** (`evals/`) that every skill change passes before it is published.
- **A scheduled agent** (`agents/morning-summary.ts`) on the Claude Agent SDK that uses the same skills and the same guard.

Live walkthrough: https://upwork-demo-w1246-m-clinic-agents.vercel.app

**Everything here runs on synthetic data.** "Northfield Specialty Clinic", its
patients, payers, staff and PR numbers are fictional. There are no credentials in
this repo.

## Install it in a department's Claude Code

```text
/plugin marketplace add berdyshevol/upwork-demo-w1246-m-clinic-agents
/plugin install clinic-agents@clinic-internal
```

`.claude-plugin/marketplace.json` makes this repo its own marketplace. For a real
clinic the marketplace is a private repo, the plugin `version` is bumped on each
release, and departments are kept on it with managed settings.

After install, skills are available as `clinic-agents:prior-auth-letter`,
`clinic-agents:referral-intake-summary`, `clinic-agents:appointment-reminder-copy`,
`clinic-agents:billing-code-check` and `clinic-agents:morning-huddle-summary`, and
the PHI guard runs on the next prompt.

To try it without installing: `claude --plugin-dir /path/to/this/repo`.
Validate with `claude plugin validate .`.

## How a skill gets better

1. **Feedback becomes checks.** Staff report what went wrong (a payer returned a
   letter, a reviewer wanted a code justified). Each item is written as a check in
   `evals/<skill>/cases.json` first, so the fix is measured.
2. **Edit SKILL.md in a pull request.** Bump `version` and add a history entry in
   `skills/<skill>/meta.json`.
3. **Record outputs for the new version** with the Agent SDK (a few cents per suite):
   ```bash
   npx tsx evals/record-outputs.ts prior-auth-letter 1.4
   ```
   This writes `evals/<skill>/outputs/v<version>.json`, which goes into the PR so
   reviewers read real outputs, not a description of them. Every case input passes
   through the PHI guard before the model call.
4. **The gate runs in CI** (`.github/workflows/skill-evals.yml`, no secrets, no
   model calls): hook tests, then `node evals/run-evals.mjs`, which fails the PR if a
   skill is below its `eval_gate` pass rate or does worse than the previous version,
   then a scan that no recorded output contains PHI.
5. **Merge publishes it.** Departments get the new version on their next plugin
   update.

The demo's prior-auth example is real data from this loop: v1.3 passes 0 of 8 cases
against the checks written from feedback, v1.4 passes 8 of 8 (outputs from
`claude-haiku-5-5`, recorded 2026-12-17).

`evals/model/` also holds a case in the `claude plugin eval` format (prompt +
regex, skill-fired and judge graders) for a model-graded check of skill triggering.
It is not run in CI because each run is a paid model call.

## How the cloud agent runs

`agents/morning-summary.ts`:

- calls `query()` from `@anthropic-ai/claude-agent-sdk` with this repo loaded as a
  local plugin (`plugins: [{ type: "local", path }]`), so it invokes the shared
  `morning-huddle-summary` skill;
- gets the schedule from an in-process MCP tool (`createSdkMcpServer`) that returns
  pseudonymous `PT-xxxx` refs only, and passes free-text notes through the PHI guard;
- registers `UserPromptSubmit`, `PreToolUse` and `PostToolUse` hook callbacks that run
  the same guard core as the Claude Code hook;
- has only three tools (`Skill`, `get_schedule`, `post_summary`), `permissionMode:
  "dontAsk"`, `strictMcpConfig: true`;
- writes a run log (ids, tool names, decisions, counts, the de-identified summary),
  masked once more before it is written.

Run it locally (uses `ANTHROPIC_API_KEY`, or a logged-in Claude Code):

```bash
npm ci
npx tsx agents/morning-summary.ts                 # posts the summary (simulated)
npx tsx agents/morning-summary.ts --drill         # PHI in the prompt: blocked before any model call
```

`.github/workflows/morning-summary.yml` runs it on a weekday cron. **It is off by
default**: the job only runs when the repository variable `MORNING_SUMMARY_ENABLED`
is `true` and the `ANTHROPIC_API_KEY` secret is set. Posting to a chat channel is
simulated in `post_summary`; production would call the clinic's Teams or Slack
webhook.

The three runs shown on the demo site (`runs/`) are real local runs from
2026-12-17: one with Sonnet, one with Haiku, and one drill that the guard blocked.

## HIPAA notes

- **BAA first.** PHI may only reach a model under a Business Associate Agreement
  with the provider (Anthropic directly, or a cloud platform that covers the model
  under its BAA). Until that is in place, the guard's job is to keep PHI out
  entirely, which is how this demo is configured.
- **Minimum necessary.** Agent tools return the fields a task needs. The morning
  summary never sees names, dates of birth or phone numbers.
- **No PHI in logs.** The audit log (`phi-audit.jsonl`) and agent run logs hold ids,
  decisions and counts per category, never text, values, or hashes of values (short
  identifiers such as SSNs are trivially reversed from a hash).
- **Fail closed.** If the hook cannot parse its input or cannot write the audit
  line, it exits with code 2 and Claude Code blocks the action.
- **Detection limits.** The guard is deterministic: rules plus a first-name list.
  It catches structured identifiers reliably, but free-text names are a weaker spot.
  A production setup adds a clinical NER pass that runs inside the BAA boundary as a
  second layer, and keeps this guard as the fast first one. A date with no
  identifier next to it is not treated as PHI (a schedule date identifies nobody);
  once an identifier is present, dates are masked too.
- **Synthetic data only** in this repo and the demo.

## Layout

```text
.claude-plugin/plugin.json        manifest (name: clinic-agents)
.claude-plugin/marketplace.json   this repo as a marketplace
skills/<skill>/SKILL.md           skill instructions
skills/<skill>/meta.json          version, owner, history, eval gate
hooks/hooks.json                  hook registration
hooks/phi-guard.mjs               the hook (stdin JSON -> stdout decision)
hooks/lib/phi.mjs                 detection, masking, policy, audit entry
hooks/lib/hook-decision.mjs       hook input -> output, shared with the demo page
hooks/tests/                      node --test
evals/<skill>/cases.json          cases + deterministic checks
evals/<skill>/outputs/            recorded outputs per version
evals/lib/runner.mjs, run-evals.mjs, record-outputs.ts
agents/morning-summary.ts         Agent SDK agent
data/sample-appointments.json     synthetic schedule
runs/                             recorded agent runs
app/, components/, lib/           the Next.js demo site
```

## Tests

```bash
npm run test:hook    # PHI guard + hook CLI (node --test)
npm run evals        # eval gate
npm run test:unit    # eval runner, de-identification, run logs, diff (vitest)
npm run test:e2e     # Playwright against a production build
```

## The demo site

Next.js (App Router) + Tailwind. `scripts/gen-plugin-data.mjs` bundles the real
plugin files into the pages at build time. The guard and the eval runner execute in
the visitor's browser. Visitor actions (publishing a skill, audit entries) live in
`localStorage` only. The site makes no model calls.

Built by [Oleg Berdyshev](https://oleg-berdyshev.vercel.app). MIT license.
