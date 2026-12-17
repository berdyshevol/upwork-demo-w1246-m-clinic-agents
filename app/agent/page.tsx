import { PageHead } from "@/components/ui";
import { AgentDemo } from "@/components/agent-demo";

export const metadata = { title: "Cloud agent - Clinic Agent Platform" };

export default function AgentPage() {
  return (
    <div>
      <PageHead kicker="Scheduled cloud agent" title="Morning huddle summary, built on the Claude Agent SDK">
        <span className="mono">agents/morning-summary.ts</span> loads the plugin, so it uses the shared <span className="mono">morning-huddle-summary</span> skill
        and the PHI guard. It reads the schedule through a tool that returns pseudonymous references only, then posts the summary for the 7:30 huddle.
      </PageHead>
      <AgentDemo />
    </div>
  );
}
