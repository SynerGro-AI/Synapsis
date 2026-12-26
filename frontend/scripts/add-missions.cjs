// Idempotently publish the 20-question missions. Run after add-math-6-8 and before
// add-lesson-concepts. The questions themselves are made in src/mission/questions.ts.
const fs = require("node:fs");
const path = require("node:path");

const FE = path.join(__dirname, "..", "public", "data", "lessons.json");
const BE = path.join(__dirname, "..", "..", "backend", "Synapsys.Api", "Data", "lessons.json");
const data = JSON.parse(fs.readFileSync(BE, "utf8"));

const missions = [
  {
    id: 615,
    phase: "math_6_8",
    title: "Mission: Voyage to New Harbor",
    description:
      "Captain the starship Meridian across 20 stops to a new home world. Every stop is a math problem from these lessons, and the number you type is what the ship does: aim too low and the torpedo falls short.",
  },
].map((mission) => ({
  ...mission,
  source: "Paul McWhorter (toptechboy.com; Patreon) — coding-education context; mission authored by Synapsis.",
  kind: "mission",
  featuredComponent: "math",
  circuit: { palette: [], required: [], notes: "" },
  codeTemplate: { language: "text", starter: "" },
  hints: [],
  output: { initial: "", status: "" },
}));

for (const mission of missions)
  if (!data.phases.some((phase) => phase.id === mission.phase)) throw new Error(`Missing phase ${mission.phase}`);
const ids = new Set(missions.map((mission) => mission.id));
data.lessons = [...data.lessons.filter((lesson) => !ids.has(lesson.id)), ...missions].sort((a, b) => a.id - b.id);

const serialized = JSON.stringify(data, null, 2) + "\n";
fs.writeFileSync(FE, serialized);
fs.writeFileSync(BE, serialized);
console.log(`Published ${missions.length} mission; catalog now has ${data.lessons.length} lessons.`);
