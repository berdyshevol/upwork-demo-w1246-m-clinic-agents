import { PageHead } from "@/components/ui";
import { GuardDemo } from "@/components/guard-demo";

export const metadata = { title: "PHI guard - Clinic Agent Platform" };

export default function GuardPage() {
  return (
    <div>
      <PageHead kicker="HIPAA guard" title="PHI guard: the Claude Code hook, running on your text">
        The plugin registers this guard on <span className="mono">UserPromptSubmit</span> and on <span className="mono">PreToolUse</span> for
        Bash, Write, Edit, WebFetch and MCP tools. A prompt with patient identifiers is blocked; identifiers in a tool call are masked; an SSN is
        always blocked. Detection is deterministic: rules plus a first-name list, no model.
      </PageHead>
      <GuardDemo />
    </div>
  );
}
