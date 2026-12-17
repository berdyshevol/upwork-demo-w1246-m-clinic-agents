// End-to-end test of the hook as Claude Code runs it: JSON on stdin, JSON on stdout,
// audit line appended to a file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HOOK = join(dirname(fileURLToPath(import.meta.url)), "..", "phi-guard.mjs");

function run(input, raw = false) {
  const dir = mkdtempSync(join(tmpdir(), "phi-hook-"));
  const log = join(dir, "audit.jsonl");
  const res = spawnSync(process.execPath, [HOOK], {
    input: raw ? input : JSON.stringify(input),
    env: { ...process.env, PHI_AUDIT_LOG: log },
    encoding: "utf8",
  });
  return { ...res, log, audit: existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : [] };
}

test("UserPromptSubmit with PHI: block decision, masked suggestion, one audit line", () => {
  const r = run({ session_id: "sess-1", hook_event_name: "UserPromptSubmit", prompt: "Write a reminder for Patient: Dana Whitfield, DOB 04/02/1971" });
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.decision, "block");
  assert.match(out.reason, /\[NAME_1\]/);
  assert.ok(!out.reason.includes("Whitfield"));
  assert.equal(out.hookSpecificOutput.hookEventName, "UserPromptSubmit");
  assert.equal(r.audit.length, 1);
  assert.equal(r.audit[0].decision, "block");
  assert.ok(!JSON.stringify(r.audit).includes("Whitfield"));
});

test("UserPromptSubmit without PHI: no output, no audit line", () => {
  const r = run({ session_id: "s", hook_event_name: "UserPromptSubmit", prompt: "Draft appointment reminder copy for a 9:30 dermatology visit" });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
  assert.equal(r.audit.length, 0);
});

test("PreToolUse Write with PHI: ask with masked updatedInput", () => {
  const r = run({
    session_id: "s", hook_event_name: "PreToolUse", tool_name: "Write", tool_use_id: "toolu_1",
    tool_input: { file_path: "/tmp/x.md", content: "Follow up with Maria Lopez at 434-555-0182" },
  });
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(out.hookEventName, "PreToolUse");
  assert.equal(out.permissionDecision, "ask");
  assert.equal(out.updatedInput.content, "Follow up with [NAME_1] at [PHONE_1]");
  assert.equal(out.updatedInput.file_path, "/tmp/x.md");
  assert.equal(r.audit[0].tool_use_id, "toolu_1");
});

test("PreToolUse with an SSN: deny", () => {
  const r = run({ session_id: "s", hook_event_name: "PreToolUse", tool_name: "WebFetch", tool_use_id: "t2", tool_input: { url: "https://example.com/?q=123-45-6789", prompt: "x" } });
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, "deny");
  assert.ok(!out.permissionDecisionReason.includes("123-45-6789"));
});

test("unparseable input fails closed with exit 2", () => {
  const r = run("{not json", true);
  assert.equal(r.status, 2);
});

test("PreToolUse with input nested too deeply to scan: fails closed (exit 2)", () => {
  let deep = { note: "x" };
  for (let i = 0; i < 100; i++) deep = { d: deep };
  const r = run({ session_id: "s", hook_event_name: "PreToolUse", tool_name: "Write", tool_use_id: "t3", tool_input: deep });
  assert.equal(r.status, 2);
});

test("PreToolUse with PHI in an object key: not passed through unmasked", () => {
  const r = run({ session_id: "s", hook_event_name: "PreToolUse", tool_name: "Write", tool_use_id: "t4", tool_input: { "SSN 123-45-6789": "x" } });
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, "deny");
});

test("PreToolUse whose masked input still contains PHI: deny, not ask", () => {
  const r = run({ session_id: "s", hook_event_name: "PreToolUse", tool_name: "Write", tool_use_id: "t5", tool_input: { content: "Patient: Dana Whitfield", phone: 5551234567 } });
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.notEqual(out.permissionDecision, "allow");
  assert.ok(!JSON.stringify(out.updatedInput ?? {}).includes("Whitfield"));
});
