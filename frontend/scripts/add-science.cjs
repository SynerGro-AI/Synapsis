// Idempotently publish University Science (lessons 901-908).
// Run after add-math-k2-pilot.cjs, which resets the science roadmap phases.
const fs = require("fs");
const path = require("path");

const FE = path.join(__dirname, "..", "public", "data", "lessons.json");
const BE = path.join(__dirname, "..", "..", "backend", "Synapsys.Api", "Data", "lessons.json");
const data = JSON.parse(fs.readFileSync(BE, "utf8"));

const phase = data.phases.find((item) => item.id === "science_university");
if (!phase) throw new Error("Missing phase science_university");
phase.concepts = ["Motion", "Energy", "Electric circuits", "Gases", "Acids and bases", "Radioactive dating", "Population genetics", "Planetary orbits"];
delete phase.status;

const credit =
  "Paul McWhorter (toptechboy.com; Patreon) — coding-education context; science activities authored by Synapsis.";

// `expected` is worked out by hand from the science, not copied from a run.
const lessons = [
  {
    title: "Where Will the Ball Land?",
    description: "A thrown ball moves sideways at a steady speed while gravity pulls it down. Those two simple motions together make its curved path.",
    theory: "Launched at speed v and angle θ, a ball lands v² × sin(2θ) / g away and rises to v² × sin²(θ) / (2g). Gravity g is 9.8 m/s². This model ignores air resistance, so real balls land a little shorter.",
    problem: "A ball leaves the ground at 20 m/s and 45°. How far does it travel, and how high does it go, in meters? Round to 2 decimals: ____, ____",
    expected: [40.82, 10.2],
    starter: "import math\nv = 20\ng = 9.8\nangle = math.radians(45)\n# Print the distance, then the greatest height.\n",
    hints: ["print(round(v ** 2 * math.sin(2 * angle) / g, 2))", "print(round(v ** 2 * math.sin(angle) ** 2 / (2 * g), 2))"],
  },
  {
    title: "Energy Never Disappears",
    description: "A falling object trades height for speed, but its total energy stays the same. That one rule answers questions that would be hard any other way.",
    theory: "Stored energy mgh becomes motion energy ½mv². Setting them equal gives v = √(2gh). The mass cancels out, so without air a hammer and a feather land together. Astronauts showed this on the Moon in 1971.",
    problem: "Something is dropped from 5 meters. Find its speed after falling half way, then as it reaches the ground, in m/s. Round to 2 decimals: ____, ____",
    expected: [7, 9.9],
    starter: "import math\ng = 9.8\n# Print the speed after falling 2.5 m, then after falling 5 m.\n",
    hints: ["for fallen in [2.5, 5]:", "    print(round(math.sqrt(2 * g * fallen), 2))"],
  },
  {
    title: "Two Paths for Current",
    description: "Add a second resistor beside the first and more current flows, not less. The electricity now has two ways to go.",
    theory: "For resistors side by side, 1/R = 1/R₁ + 1/R₂, so the total is always smaller than either one. Ohm's law then gives the current: I = V / R. Homes are wired this way so each lamp works on its own.",
    problem: "A 12 volt battery feeds a 6 Ω and a 3 Ω resistor side by side. Find the total resistance in ohms, then the total current in amps: ____, ____",
    expected: [2, 6],
    starter: "volts = 12\nr1 = 6\nr2 = 3\n# Print the combined resistance, then the current.\n",
    hints: ["total = 1 / (1 / r1 + 1 / r2)", "print(round(total, 3))", "print(round(volts / total, 3))"],
  },
  {
    title: "Heat a Sealed Container",
    description: "Gas particles hit the walls of their container, and that is pressure. Warm the gas and they hit harder and more often.",
    theory: "The ideal gas law is PV = nRT. With P in atmospheres and V in liters, R is 0.08206. T must be in kelvin, which is °C + 273.15. If the volume cannot change, doubling the kelvin temperature doubles the pressure.",
    problem: "One mole of gas is sealed in 22.4 liters. Find its pressure at 273.15 K, then at 546.3 K, in atmospheres. Round to 2 decimals: ____, ____",
    expected: [1, 2],
    starter: "n = 1\nR = 0.08206\nvolume = 22.4\n# Print the pressure at 273.15 K, then at 546.3 K.\n",
    hints: ["for kelvin in [273.15, 546.3]:", "    print(round(n * R * kelvin / volume, 2))"],
  },
  {
    title: "What pH Really Measures",
    description: "The pH scale squeezes an enormous range of acid strengths into small numbers. Each step down means ten times more acid.",
    theory: "pH = −log₁₀(hydrogen ion concentration in moles per liter). A concentration of 0.001 is 10⁻³, so its pH is 3. Because the scale is logarithmic, pH 3 is ten times more acidic than pH 4.",
    problem: "Find the pH when the hydrogen ion concentration is 0.001, then when it is 0.000025. Round to 2 decimals: ____, ____",
    expected: [3, 4.6],
    starter: "import math\n# Print the pH for 0.001, then for 0.000025.\n",
    hints: ["for ions in [0.001, 0.000025]:", "    print(round(-math.log10(ions), 2))"],
  },
  {
    title: "Read the Age of a Fossil",
    description: "Living things keep taking in carbon-14. When they die, it slowly decays like a clock that has just been started.",
    theory: "Half of any carbon-14 is gone after 5730 years, so the fraction left is 0.5^(years / 5730). Working backwards, years = 5730 × log₂(1 / fraction). The method works up to about 50,000 years, after which too little is left to measure.",
    problem: "What fraction of the carbon-14 is left after 11,460 years? And how many years old is a sample with 80% left, to the nearest year? ____, ____",
    expected: [0.25, 1845],
    starter: "import math\nhalf_life = 5730\n# Print the fraction after 11460 years, then the age with 0.8 left.\n",
    hints: ["print(0.5 ** (11460 / half_life))", "print(round(half_life * math.log2(1 / 0.8)))"],
  },
  {
    title: "Hidden Genes in a Population",
    description: "Many more people carry a gene than show it. The Hardy-Weinberg rule estimates how many carriers there are.",
    theory: "Suppose a recessive trait needs two copies of a gene. If its share of the gene pool is q, then q² of people show it. With p = 1 − q, the carriers are 2pq. This assumes a large population that mates at random with no natural selection.",
    problem: "A recessive trait appears in 4% of a population. Find q, then p, then the fraction who are carriers. Round to 2 decimals: ____, ____, ____",
    expected: [0.2, 0.8, 0.32],
    starter: "import math\nshow_trait = 0.04\n# Print q, then p, then the fraction of carriers.\n",
    hints: ["q = math.sqrt(show_trait)", "p = 1 - q", "print(round(q, 2))", "print(round(p, 2))", "print(round(2 * p * q, 2))"],
  },
  {
    title: "How Long Is a Year on Mars?",
    description: "Planets farther from the Sun take much longer to go around it. Kepler published the exact pattern in 1619, before anyone could explain it.",
    theory: "Kepler's third law says T² = a³, where T is in Earth years and a is the average distance from the Sun in astronomical units (Earth is 1). So T = a^1.5. Newton later showed that gravity is the reason.",
    problem: "Mars is 1.524 units from the Sun and Jupiter is 5.203. Find the length of each planet's year in Earth years, rounded to 2 decimals: ____, ____",
    expected: [1.88, 11.87],
    starter: "# Print the year length for Mars, then for Jupiter.\n",
    hints: ["for distance in [1.524, 5.203]:", "    print(round(distance ** 1.5, 2))"],
  },
].map(({ title, description, theory, problem, expected, starter, hints }, index) => {
  if (problem.split("____").length - 1 !== expected.length) throw new Error(`Blank count mismatch in "${title}"`);
  return {
    id: 901 + index,
    phase: phase.id,
    title,
    description,
    source: credit,
    kind: "math",
    math: { theory, problem, expected },
    featuredComponent: "math",
    circuit: { palette: [], required: [], notes: "" },
    codeTemplate: { language: "python", starter: `${starter}# Type your code here:\n` },
    hints,
    output: { initial: "Run your program to see the result.", status: "Waiting for your Python..." },
  };
});

data.lessons = [...data.lessons.filter((item) => item.id < 901 || item.id > 908), ...lessons].sort((a, b) => a.id - b.id);

const serialized = JSON.stringify(data, null, 2) + "\n";
fs.writeFileSync(FE, serialized);
fs.writeFileSync(BE, serialized);
console.log(`Published Science lessons 901-908; catalog now has ${data.lessons.length} lessons.`);
