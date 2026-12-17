import { PageHead } from "@/components/ui";
import { SkillsDemo } from "@/components/skills-demo";

export const metadata = { title: "Shared skills - Clinic Agent Platform" };

export default function SkillsPage() {
  return (
    <div>
      <PageHead kicker="Shared skills" title="Skills catalog and the improvement loop">
        Each skill is a folder in the plugin repo with an owner department, a version and an eval suite. Below, replay how the
        prior-auth letter skill went from v1.3 to v1.4: staff feedback, the SKILL.md edit, evals on eight example cases, and the
        release to every department.
      </PageHead>
      <SkillsDemo />
    </div>
  );
}
