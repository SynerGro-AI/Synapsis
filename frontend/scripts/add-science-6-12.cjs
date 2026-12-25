// Idempotently publish Science for grades 6-12 (lessons 841-854 and 861-876).
// Run after add-science and before add-lesson-concepts. Lesson text lives in
// science-6-12.cjs.
const fs = require("node:fs");
const path = require("node:path");
const lessons = require("./science-6-12.cjs");

const FE = path.join(__dirname, "..", "public", "data", "lessons.json");
const BE = path.join(__dirname, "..", "..", "backend", "Synapsys.Api", "Data", "lessons.json");
const data = JSON.parse(fs.readFileSync(BE, "utf8"));

for (const id of ["science_6_8", "science_9_12"]) {
  const phase = data.phases.find((item) => item.id === id);
  if (!phase) throw new Error(`Missing phase ${id}`);
  delete phase.status;
  // Grades 3-5 is not open yet, so nothing can be required first.
  if (id === "science_6_8") delete phase.prerequisites;
}

const published = lessons.map(({ id, phase, title, description, theory, problem, expected, starter, hints }) => {
  if (problem.split("____").length - 1 !== expected.length) throw new Error(`Blank count mismatch in "${title}"`);
  return {
    id,
    phase,
    title,
    description,
    source: "Paul McWhorter (toptechboy.com; Patreon) — coding-education context; science activities authored by Synapsis.",
    kind: "math",
    math: { theory, problem, expected },
    featuredComponent: "math",
    circuit: { palette: [], required: [], notes: "" },
    codeTemplate: { language: "python", starter: `${starter}# Type your code here:\n` },
    hints,
    output: { initial: "Run your program to see the result.", status: "Waiting for your Python..." },
  };
});
const ids = new Set(published.map((lesson) => lesson.id));
data.lessons = [...data.lessons.filter((lesson) => !ids.has(lesson.id)), ...published].sort((a, b) => a.id - b.id);

const serialized = JSON.stringify(data, null, 2) + "\n";
fs.writeFileSync(FE, serialized);
fs.writeFileSync(BE, serialized);
console.log(`Published Science for grades 6-12 (${published.length} lessons); catalog now has ${data.lessons.length} lessons.`);
