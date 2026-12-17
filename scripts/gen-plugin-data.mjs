// Bundles the plugin's real files (skills, evals, recorded outputs, agent runs,
// manifests) into one JSON the web demo imports. Runs before dev/build/test, so
// the pages always show what is in the repo - nothing is retyped for the UI.
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deidentifySchedule } from "../agents/lib/appointments.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const json = (p) => JSON.parse(read(p));

const skills = readdirSync(join(ROOT, "skills"))
  .filter((s) => existsSync(join(ROOT, "skills", s, "SKILL.md")))
  .map((name) => {
    const md = read(`skills/${name}/SKILL.md`);
    const description = (md.match(/^description:\s*(.+)$/m) || [])[1] || "";
    const meta = json(`skills/${name}/meta.json`);
    const suite = json(`evals/${name}/cases.json`);
    const outDir = join(ROOT, "evals", name, "outputs");
    const outputs = existsSync(outDir)
      ? Object.fromEntries(readdirSync(outDir).filter((f) => f.endsWith(".json")).map((f) => {
          const rec = json(`evals/${name}/outputs/${f}`);
          return [rec.version, rec];
        }))
      : {};
    const prevDir = join(ROOT, "evals", name, "previous");
    const previous = existsSync(prevDir)
      ? Object.fromEntries(readdirSync(prevDir).map((f) => [f.replace(/^SKILL\.v|\.md$/g, ""), read(`evals/${name}/previous/${f}`)]))
      : {};
    return { name, description, skillMd: md, meta, suite, outputs, previous };
  });

const runsDir = join(ROOT, "runs");
const runs = existsSync(runsDir)
  ? readdirSync(runsDir).filter((f) => f.endsWith(".json")).sort().reverse().map((f) => json(`runs/${f}`))
  : [];

const rawSchedule = json("data/sample-appointments.json");
const view = deidentifySchedule(rawSchedule);

const data = {
  generatedFrom: "repo files via scripts/gen-plugin-data.mjs",
  plugin: json(".claude-plugin/plugin.json"),
  marketplace: json(".claude-plugin/marketplace.json"),
  hooksJson: read("hooks/hooks.json"),
  workflowYml: read(".github/workflows/morning-summary.yml"),
  skills,
  runs,
  schedule: {
    date: rawSchedule.schedule_date,
    raw: rawSchedule.appointments,
    deidentified: view.appointments,
    guardEvents: view.guardEvents,
  },
};
mkdirSync(join(ROOT, "lib", "generated"), { recursive: true });
writeFileSync(join(ROOT, "lib", "generated", "plugin-data.json"), JSON.stringify(data));
console.log(`plugin-data.json: ${skills.length} skills, ${runs.length} runs`);
