// The hook's decision logic as a pure function: Claude Code hook input JSON in,
// { output, audit } out. Used by hooks/phi-guard.mjs (the real hook) and by the
// demo's /guard page, so the page shows exactly what the hook would return.
import { evaluate, collectStrings, maskDeep, auditEntry, POLICY_VERSION } from "./phi.mjs";

/**
 * Pure decision function: hook input object -> { output, audit }.
 * `output` is what goes to stdout (null = no decision, normal flow).
 */
export function handleHookInput(input, { now = () => new Date().toISOString(), newId = () => globalThis.crypto.randomUUID() } = {}) {
  const event = input?.hook_event_name;
  if (event === "UserPromptSubmit") {
    const result = evaluate(String(input.prompt ?? ""), "prompt");
    if (result.decision === "allow") return { output: null, audit: null };
    const cats = Object.entries(result.counts).map(([k, v]) => `${k} x${v}`).join(", ");
    return {
      output: {
        decision: "block",
        reason:
          `PHI guard (${POLICY_VERSION}) blocked this prompt: it contains ${cats}. ` +
          `Patient identifiers must not be sent to a model outside the approved workflow. ` +
          `Resend with identifiers removed, for example:\n\n${result.masked}`,
        hookSpecificOutput: { hookEventName: "UserPromptSubmit", suppressOriginalPrompt: true },
      },
      audit: auditEntry({
        eventId: newId(), ts: now(), hookEvent: event, sessionId: input.session_id,
        decision: "block", counts: result.counts,
      }),
    };
  }
  if (event === "PreToolUse") {
    const text = collectStrings(input.tool_input).join("\n");
    const result = evaluate(text, "tool");
    if (result.decision === "allow") return { output: null, audit: null };
    const audit = auditEntry({
      eventId: newId(), ts: now(), hookEvent: event, sessionId: input.session_id,
      toolName: input.tool_name, toolUseId: input.tool_use_id, decision: result.decision, counts: result.counts,
    });
    const cats = Object.keys(result.counts).join(", ");
    if (result.decision === "block") {
      return {
        output: {
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "deny",
            permissionDecisionReason: `PHI guard blocked ${input.tool_name}: input contains ${cats}, which this policy never lets leave the session. Remove it and retry.`,
          },
        },
        audit,
      };
    }
    // Fail closed: detection runs on the joined text, masking runs per field, so
    // re-scan what masking produced. If anything is still found (PHI split across
    // fields, numbers, object keys), deny instead of passing it on.
    const masked = maskDeep(input.tool_input);
    if (evaluate(collectStrings(masked).join("\n"), "tool").decision !== "allow") {
      return {
        output: {
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "deny",
            permissionDecisionReason: `PHI guard blocked ${input.tool_name}: ${cats} could not be fully masked. Remove it and retry.`,
          },
        },
        audit: { ...audit, decision: "block" },
      };
    }
    // Mask and let the normal permission flow continue ("ask" shows the masked input
    // to the person; it never auto-approves a call the user would otherwise review).
    return {
      output: {
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "ask",
          permissionDecisionReason: `PHI guard masked ${cats} in this ${input.tool_name} call.`,
          updatedInput: masked,
        },
      },
      audit,
    };
  }
  return { output: null, audit: null };
}

