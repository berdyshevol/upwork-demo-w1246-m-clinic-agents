#!/usr/bin/env node
// Claude Code hook: PHI guard for UserPromptSubmit and PreToolUse.
//
// stdin : the hook input JSON Claude Code sends (hook_event_name, prompt | tool_name + tool_input, ...)
// stdout: decision JSON in the documented shape (decision/reason for UserPromptSubmit,
//         hookSpecificOutput.permissionDecision/updatedInput for PreToolUse)
// audit : one JSON line per PHI event appended to $PHI_AUDIT_LOG, else
//         $CLAUDE_PLUGIN_DATA/phi-audit.jsonl. The line holds ids and counts only.
//
// Fails closed: if the input cannot be parsed, or anything throws, the hook exits 2 (Claude Code blocks).

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { handleHookInput } from "./lib/hook-decision.mjs";

function auditPath(env = process.env) {
  if (env.PHI_AUDIT_LOG) return env.PHI_AUDIT_LOG;
  const base = env.CLAUDE_PLUGIN_DATA || join(env.CLAUDE_PROJECT_DIR || process.cwd(), ".claude");
  return join(base, "phi-audit.jsonl");
}

async function main() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    process.stderr.write("PHI guard: could not parse hook input; blocking to stay safe.\n");
    process.exit(2);
  }
  let output, audit;
  try {
    ({ output, audit } = handleHookInput(input));
  } catch {
    process.stderr.write("PHI guard: could not scan this input; blocking to stay safe.\n");
    process.exit(2);
  }
  if (audit) {
    const file = auditPath();
    try {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, JSON.stringify(audit) + "\n");
    } catch (err) {
      process.stderr.write(`PHI guard: audit log not writable (${err.code ?? "error"}); blocking.\n`);
      process.exit(2);
    }
  }
  if (output) process.stdout.write(JSON.stringify(output));
  process.exit(0);
}

main().catch(() => {
  process.stderr.write("PHI guard: unexpected error; blocking to stay safe.\n");
  process.exit(2);
});
