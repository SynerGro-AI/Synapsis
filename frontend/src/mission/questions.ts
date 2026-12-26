// The 20 questions of a mission. The game and the plain question page use exactly
// the same ones. Numbers come from a seed, so every voyage is different but can be
// resumed, and every answer is worked out here from those numbers.

export type Action = "aim" | "jump" | "power" | "cargo";
export type Target = "drone" | "rock";

export interface Question {
  /** The lesson that teaches this. */
  lesson: number;
  topic: string;
  /** What the ship does with the answer. */
  action: Action;
  /** What is out there to aim at. The picture must match the words. */
  target: Target;
  text: string;
  unit: string;
  answer: number;
  /** How far off still counts, for rounding. */
  tolerance: number;
  hint: string;
  steps: string[];
}

export type Random = () => number;

/** A small repeatable random number generator (mulberry32). */
export function seeded(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (random: Random, low: number, high: number) => low + Math.floor(random() * (high - low + 1));
const pick = <T,>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)];
/** Tidy away floating point dust. */
const tidy = (value: number) => Number(value.toFixed(6));
const show = (value: number) => String(tidy(value)).replace("-", "−");

export function shuffle<T>(random: Random, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type Draft = Omit<Question, "lesson" | "topic" | "action" | "target" | "tolerance"> & { tolerance?: number };
interface Topic {
  lesson: number;
  topic: string;
  action: Action;
  easy: (random: Random) => Draft;
  hard: (random: Random) => Draft;
}

const TRIANGLES = [
  [3, 4, 5],
  [4, 3, 5],
  [5, 12, 13],
  [8, 15, 17],
] as const;

function fraction([top, bottom]: readonly [number, number]): Draft {
  const exact = top / bottom;
  const answer = Number(exact.toFixed(3));
  return {
    text: `A rock is on a collision course. Set the laser lens to ${top}/${bottom}, written as a decimal with 3 digits after the point.`,
    unit: "",
    answer,
    hint: `${top}/${bottom} means ${top} ÷ ${bottom}. Keep dividing until you have 4 digits after the point, then round.`,
    steps: [
      Math.abs(exact - answer) < 1e-9
        ? `${top} ÷ ${bottom} = ${answer}. It stops there.`
        : `${top} ÷ ${bottom} ≈ ${exact.toFixed(5)}, and it never ends.`,
      `To 3 digits after the point: ${answer.toFixed(3)}.`,
    ],
  };
}

const TOPICS: Topic[] = [
  {
    lesson: 601,
    topic: "Which Is the Better Buy?",
    action: "cargo",
    easy: (r) => {
      const [countA, countB] = [pick(r, [5, 6, 8, 10]), pick(r, [12, 15, 20])];
      const priceA = between(r, 4, 9);
      const priceB = priceA + pick(r, [-2, -1, 1, 2]);
      const best = Math.min(priceA, priceB);
      return {
        text: `You need fuel cells. Dock 1 sells ${countA} for ${countA * priceA} credits. Dock 2 sells ${countB} for ${countB * priceB} credits. How many credits does one cell cost at the cheaper dock?`,
        unit: "credits",
        answer: best,
        hint: "Divide each price by the number of cells, then compare.",
        steps: [
          `Dock 1: ${countA * priceA} ÷ ${countA} = ${priceA} credits a cell.`,
          `Dock 2: ${countB * priceB} ÷ ${countB} = ${priceB} credits a cell.`,
          `The cheaper one is ${best} credits.`,
        ],
      };
    },
    hard: (r) => {
      const [countA, countB] = [pick(r, [4, 8]), pick(r, [6, 10])];
      const priceA = between(r, 3, 7) + 0.5;
      const priceB = priceA + pick(r, [-1, 1]);
      const [best, need] = [Math.min(priceA, priceB), pick(r, [20, 30, 40])];
      return {
        text: `Dock 1 sells ${countA} oxygen tanks for ${show(countA * priceA)} credits. Dock 2 sells ${countB} for ${show(countB * priceB)}. You need ${need} tanks. How many credits will you pay at the cheaper dock?`,
        unit: "credits",
        answer: best * need,
        hint: "Find the price of one tank at each dock. Then multiply the lower price by the tanks you need.",
        steps: [
          `Dock 1: ${show(countA * priceA)} ÷ ${countA} = ${show(priceA)} credits a tank.`,
          `Dock 2: ${show(countB * priceB)} ÷ ${countB} = ${show(priceB)} credits a tank.`,
          `At the cheaper dock: ${show(best)} × ${need} = ${show(best * need)} credits.`,
        ],
      };
    },
  },
  {
    lesson: 602,
    topic: "Mix the Same Green",
    action: "power",
    easy: (r) => {
      const [blue, clear] = pick(r, [[2, 3], [2, 5], [3, 4], [3, 5], [4, 7], [5, 8]] as const);
      const lots = between(r, 3, 9);
      return {
        text: `The engines are overheating. Coolant is mixed with ${blue} liters of blue for every ${clear} liters of clear. You have ${blue * lots} liters of blue. How many liters of clear do you need?`,
        unit: "liters",
        answer: clear * lots,
        hint: `How many groups of ${blue} are in ${blue * lots}? You need that many groups of ${clear}.`,
        steps: [`${blue * lots} ÷ ${blue} = ${lots} groups.`, `${lots} × ${clear} = ${clear * lots} liters of clear.`],
      };
    },
    hard: (r) => {
      const [blue, clear] = pick(r, [[2, 3], [2, 5], [3, 4], [3, 5], [4, 7]] as const);
      const lots = between(r, 6, 12);
      const total = (blue + clear) * lots;
      return {
        text: `The coolant tank holds ${total} liters altogether, mixed ${blue} parts blue to ${clear} parts clear. How many liters of blue are in it?`,
        unit: "liters",
        answer: blue * lots,
        hint: "Add the parts first. How big is one part?",
        steps: [
          `${blue} + ${clear} = ${blue + clear} parts altogether.`,
          `One part: ${total} ÷ ${blue + clear} = ${lots} liters.`,
          `Blue: ${lots} × ${blue} = ${blue * lots} liters.`,
        ],
      };
    },
  },
  {
    lesson: 603,
    topic: "25% Off",
    action: "power",
    easy: (r) => {
      const total = pick(r, [80, 120, 160, 200, 240, 300, 400]);
      const percent = pick(r, [10, 15, 20, 25, 30, 35, 40, 60, 75].filter((p) => (total * p) % 100 === 0));
      const lost = (total * percent) / 100;
      return {
        text: `The shields hold ${total} units of energy. A plasma storm drains ${percent}% of it. How many units are left?`,
        unit: "units",
        answer: total - lost,
        hint: `Find ${percent}% of ${total}, then take it away.`,
        steps: [`Drained: ${total} × ${percent} ÷ 100 = ${lost} units.`, `Left: ${total} − ${lost} = ${total - lost} units.`],
      };
    },
    hard: (r) => {
      const total = pick(r, [200, 400, 600, 800]);
      const [first, second] = [pick(r, [10, 20, 25, 50]), pick(r, [10, 20, 50])];
      const middle = (total * (100 - first)) / 100;
      const end = (middle * (100 - second)) / 100;
      return {
        text: `The shields hold ${total} units. One storm drains ${first}% of them. A second storm drains ${second}% of what is left. How many units remain?`,
        unit: "units",
        answer: end,
        hint: "Do one storm at a time. The second percent is taken from the smaller amount.",
        steps: [
          `After the first storm, ${100 - first}% is left: ${total} × ${100 - first} ÷ 100 = ${show(middle)} units.`,
          `After the second, ${100 - second}% of that is left: ${show(middle)} × ${100 - second} ÷ 100 = ${show(end)} units.`,
        ],
      };
    },
  },
  {
    lesson: 604,
    topic: "Below Zero",
    action: "power",
    easy: (r) => {
      const [start, rise, fall] = [-between(r, 8, 25), between(r, 9, 30), between(r, 5, 19)];
      return {
        text: `The cargo bay is at −${-start} degrees. The heater warms it by ${rise} degrees, then an open hatch cools it by ${fall}. What is the temperature now?`,
        unit: "degrees",
        answer: start + rise - fall,
        hint: "Think of a number line. Warming moves up, cooling moves down, and you can pass zero.",
        steps: [
          `Warm it: ${show(start)} + ${rise} = ${show(start + rise)}.`,
          `Cool it: ${show(start + rise)} − ${fall} = ${show(start + rise - fall)} degrees.`,
        ],
      };
    },
    hard: (r) => {
      const [start, drop, hours] = [between(r, 5, 15), between(r, 3, 6), between(r, 4, 8)];
      return {
        text: `The heating fails. The crew deck is at ${start} degrees and drops ${drop} degrees every hour. What is the temperature after ${hours} hours?`,
        unit: "degrees",
        answer: start - drop * hours,
        hint: `How much does it drop in ${hours} hours altogether? Take that from ${start}.`,
        steps: [
          `Total drop: ${drop} × ${hours} = ${drop * hours} degrees.`,
          `Now: ${start} − ${drop * hours} = ${show(start - drop * hours)} degrees.`,
        ],
      };
    },
  },
  {
    lesson: 605,
    topic: "Decimals That Never End",
    action: "aim",
    easy: (r) =>
      fraction(pick(r, [[1, 8], [3, 8], [5, 8], [7, 8], [2, 3], [1, 6], [5, 6], [4, 9], [7, 9], [2, 11], [5, 11], [5, 12]] as const)),
    hard: (r) =>
      fraction(pick(r, [[11, 8], [13, 8], [7, 3], [11, 6], [17, 6], [16, 9], [25, 9], [15, 11], [19, 12], [23, 16]] as const)),
  },
  {
    lesson: 606,
    topic: "Which Goes First?",
    action: "aim",
    easy: (r) => {
      const [a, b, d] = [between(r, 3, 12), between(r, 3, 8), between(r, 2, 5)];
      const c = d + between(r, 2, 6);
      return {
        text: `A rogue drone is ahead. The targeting computer needs this worked out: ${a} + ${b} × (${c} − ${d}). What number do you type in?`,
        unit: "",
        answer: a + b * (c - d),
        hint: "Brackets first, then multiply, then add.",
        steps: [
          `Brackets: ${c} − ${d} = ${c - d}.`,
          `Multiply: ${b} × ${c - d} = ${b * (c - d)}.`,
          `Add: ${a} + ${b * (c - d)} = ${a + b * (c - d)}.`,
        ],
      };
    },
    hard: (r) => {
      const [a, b, c, d] = [between(r, 2, 5), between(r, 3, 6), between(r, 2, 5), between(r, 2, 6)];
      return {
        text: `The drone is dodging. Work out ${a} × ${b}² − ${c} × ${d} for the targeting computer.`,
        unit: "",
        answer: a * b * b - c * d,
        hint: "The power goes first, then both multiplications, and the subtraction last.",
        steps: [
          `Power: ${b} × ${b} = ${b * b}.`,
          `Multiply: ${a} × ${b * b} = ${a * b * b} and ${c} × ${d} = ${c * d}.`,
          `Subtract: ${a * b * b} − ${c * d} = ${show(a * b * b - c * d)}.`,
        ],
      };
    },
  },
  {
    lesson: 607,
    topic: "Find the Mystery Number",
    action: "aim",
    easy: (r) => {
      const [times, plus, x] = [between(r, 3, 9), between(r, 4, 20), between(r, 6, 19)];
      const total = times * x + plus;
      return {
        text: `Enemy drone! The scanner says that ${times} times its distance, plus ${plus}, equals ${total}. How many kilometers away is it?`,
        unit: "km",
        answer: x,
        hint: `Undo the steps backwards. Take away ${plus} first.`,
        steps: [`Take away ${plus}: ${total} − ${plus} = ${total - plus}.`, `Divide by ${times}: ${total - plus} ÷ ${times} = ${x} km.`],
      };
    },
    hard: (r) => {
      const [small, x, gap, plus] = [between(r, 2, 4), between(r, 5, 14), between(r, 2, 5), between(r, 2, 12)];
      const big = small + gap;
      const other = gap * x + plus;
      return {
        text: `Two scanners agree about a drone: ${big} times its distance plus ${plus} equals ${small} times its distance plus ${other}. How many kilometers away is it?`,
        unit: "km",
        answer: x,
        hint: `Take ${small} times the distance from both sides, then take ${plus} from both sides.`,
        steps: [
          `Take ${small} distances from both sides: ${big} − ${small} = ${gap} distances on the left.`,
          `Take ${plus} from both sides: ${other} − ${plus} = ${other - plus}.`,
          `Divide: ${other - plus} ÷ ${gap} = ${x} km.`,
        ],
      };
    },
  },
  {
    lesson: 608,
    topic: "The Taxi Fare",
    action: "jump",
    easy: (r) => {
      const [start, each, far] = [between(r, 8, 25), between(r, 2, 6), between(r, 5, 14)];
      return {
        text: `The jump drive burns ${start} units of fuel to start, plus ${each} for every light-year. How many units do you load for a jump of ${far} light-years?`,
        unit: "units",
        answer: start + each * far,
        hint: "Work out the fuel for the light-years, then add the starting amount.",
        steps: [`For the distance: ${each} × ${far} = ${each * far} units.`, `Add the start: ${start} + ${each * far} = ${start + each * far} units.`],
      };
    },
    hard: (r) => {
      const [start, each, far] = [between(r, 8, 25), between(r, 3, 7), between(r, 6, 15)];
      const total = start + each * far;
      return {
        text: `You have ${total} units of fuel. The jump drive burns ${start} to start, plus ${each} for every light-year. How many light-years can you jump?`,
        unit: "light-years",
        answer: far,
        hint: `Take away the ${start} it needs to start. How many lots of ${each} are left?`,
        steps: [`After starting: ${total} − ${start} = ${each * far} units.`, `Divide: ${each * far} ÷ ${each} = ${far} light-years.`],
      };
    },
  },
  {
    lesson: 609,
    topic: "When Do Two Plans Cost the Same?",
    action: "jump",
    easy: (r) => {
      const [slow, faster, hours] = [between(r, 2, 6), between(r, 3, 8), between(r, 3, 9)];
      return {
        text: `A runaway cargo ship is ${faster * hours} light-minutes ahead of you. It moves ${slow} light-minutes every hour, and you move ${slow + faster}. How many hours until you catch it?`,
        unit: "hours",
        answer: hours,
        hint: "How much closer do you get every hour?",
        steps: [
          `You gain ${slow + faster} − ${slow} = ${faster} light-minutes every hour.`,
          `Divide the gap: ${faster * hours} ÷ ${faster} = ${hours} hours.`,
        ],
      };
    },
    hard: (r) => {
      const [low, gap, far, base] = [between(r, 2, 4), between(r, 2, 4), between(r, 4, 12), between(r, 3, 10)];
      const high = base + gap * far;
      return {
        text: `Engine A burns ${high} fuel to start and ${low} for each light-year. Engine B burns ${base} to start and ${low + gap} for each light-year. For how many light-years do they burn the same amount?`,
        unit: "light-years",
        answer: far,
        hint: "Engine A burns more at the start. How much does engine B catch up on every light-year?",
        steps: [
          `Engine A burns ${high} − ${base} = ${gap * far} more at the start.`,
          `Engine B burns ${low + gap} − ${low} = ${gap} more for each light-year.`,
          `They match after ${gap * far} ÷ ${gap} = ${far} light-years.`,
        ],
      };
    },
  },
  {
    lesson: 610,
    topic: "Is a Bigger Pizza a Better Deal?",
    action: "power",
    easy: (r) => {
      const radius = between(r, 2, 10);
      const area = tidy(3.14 * radius * radius);
      return {
        text: `A meteor punched a round hole in the hull with a radius of ${radius} meters. How many square meters of plating cover it? Use 3.14 for π.`,
        unit: "square meters",
        answer: area,
        tolerance: area * 0.0006 + 0.05,
        hint: "Area is π × radius × radius.",
        steps: [
          `Radius times radius: ${radius} × ${radius} = ${radius * radius}.`,
          `Times π: 3.14 × ${radius * radius} = ${show(area)} square meters.`,
        ],
      };
    },
    hard: (r) => {
      const inner = between(r, 2, 5);
      const outer = inner + between(r, 1, 4);
      const squares = outer * outer - inner * inner;
      const area = tidy(3.14 * squares);
      return {
        text: `The docking ring needs a new surface. It is a flat ring: the outside radius is ${outer} meters and the hole has a radius of ${inner} meters. What is its area in square meters? Use 3.14 for π.`,
        unit: "square meters",
        answer: area,
        tolerance: area * 0.0006 + 0.05,
        hint: "Find the area of the whole circle, then take away the hole.",
        steps: [
          `Outside: ${outer} × ${outer} = ${outer * outer}. Hole: ${inner} × ${inner} = ${inner * inner}.`,
          `Take away the hole: ${outer * outer} − ${inner * inner} = ${squares}.`,
          `Times π: 3.14 × ${squares} = ${show(area)} square meters.`,
        ],
      };
    },
  },
  {
    lesson: 611,
    topic: "How Tall Is the Pole?",
    action: "aim",
    easy: (r) => {
      const [a, b, c] = pick(r, TRIANGLES);
      const k = between(r, 1, a > 4 ? 2 : 5);
      return {
        text: `A drone is ${a * k} km ahead of you and ${b * k} km above. How many kilometers must your torpedo travel in a straight line?`,
        unit: "km",
        answer: c * k,
        hint: "Square both distances, add them, then take the square root.",
        steps: [
          `Square them: ${a * k} × ${a * k} = ${(a * k) ** 2} and ${b * k} × ${b * k} = ${(b * k) ** 2}.`,
          `Add: ${(a * k) ** 2} + ${(b * k) ** 2} = ${(c * k) ** 2}.`,
          `Square root: √${(c * k) ** 2} = ${c * k} km.`,
        ],
      };
    },
    hard: (r) => {
      const [a, b, c] = pick(r, TRIANGLES);
      const k = between(r, 1, a > 4 ? 2 : 5);
      return {
        text: `A drone is ${c * k} km away in a straight line. It is ${a * k} km above you. How many kilometers ahead is it?`,
        unit: "km",
        answer: b * k,
        hint: "The straight line is the longest side. Square it, then take away the other square.",
        steps: [
          `Square them: ${c * k} × ${c * k} = ${(c * k) ** 2} and ${a * k} × ${a * k} = ${(a * k) ** 2}.`,
          `Subtract: ${(c * k) ** 2} − ${(a * k) ** 2} = ${(b * k) ** 2}.`,
          `Square root: √${(b * k) ** 2} = ${b * k} km.`,
        ],
      };
    },
  },
  {
    lesson: 612,
    topic: "Turn a Shape",
    action: "aim",
    easy: (r) => {
      const x = between(r, 3, 9);
      const y = pick(r, [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => n !== x));
      return {
        text: `On the radar, an asteroid is at (${x}, ${y}). It swings a quarter turn to the left around (0, 0). What is its new x?`,
        unit: "",
        answer: -y,
        hint: "A quarter turn to the left sends (x, y) to (−y, x).",
        steps: ["The rule sends (x, y) to (−y, x).", `Here y is ${y}, so the new x is −${y}.`, `The asteroid is now at (−${y}, ${x}).`],
      };
    },
    hard: (r) => {
      const [x, y, up] = [between(r, 2, 9), between(r, 2, 9), between(r, 2, 7)];
      return {
        text: `An asteroid at (${x}, ${y}) swings a quarter turn to the left around (0, 0), then drifts up ${up}. What is its new y?`,
        unit: "",
        answer: x + up,
        hint: "Do the turn first: (x, y) goes to (−y, x). Then add the drift to y.",
        steps: [`After the turn it is at (−${y}, ${x}), so y is ${x}.`, `Drift up: ${x} + ${up} = ${x + up}.`],
      };
    },
  },
  {
    lesson: 613,
    topic: "One Unusual Number",
    action: "power",
    easy: (r) => {
      const middle = between(r, 14, 30);
      const values = [middle - between(r, 3, 6), middle - between(r, 1, 2), middle, middle + between(r, 1, 4), middle + between(r, 50, 90)];
      return {
        text: `Five sensors measure the radiation: ${shuffle(r, values).join(", ")}. One of them is faulty, so use the median. What is it?`,
        unit: "",
        answer: middle,
        hint: "Put them in order from smallest to largest. Which is in the middle?",
        steps: [`In order: ${values.join(", ")}.`, `The middle one is ${middle}.`],
      };
    },
    hard: (r) => {
      const mean = between(r, 15, 30);
      const [a, b, c] = [between(r, 1, 6), between(r, 1, 6), between(r, 1, 6)];
      const values = shuffle(r, [mean - a, mean - b, mean + a + c, mean + b, mean - c]);
      return {
        text: `Five sensors measure the radiation: ${values.join(", ")}. They all work this time. What is the mean?`,
        unit: "",
        answer: mean,
        hint: "Add them all up, then divide by how many there are.",
        steps: [`Add: ${values.join(" + ")} = ${mean * 5}.`, `Divide: ${mean * 5} ÷ 5 = ${mean}.`],
      };
    },
  },
  {
    lesson: 614,
    topic: "Why Two Dice Love 7",
    action: "jump",
    easy: (r) => {
      const lanes = pick(r, [20, 25, 40, 50]);
      const mines = between(r, 2, 9) * (lanes === 40 ? 2 : 1);
      const safe = lanes - mines;
      return {
        text: `There are ${lanes} lanes through the minefield, and ${mines} of them have mines. You must pick one without looking. What is the chance that it is safe, as a percent?`,
        unit: "percent",
        answer: (safe * 100) / lanes,
        hint: "How many lanes are safe? Divide by all the lanes, then multiply by 100.",
        steps: [`Safe lanes: ${lanes} − ${mines} = ${safe}.`, `As a percent: ${safe} ÷ ${lanes} × 100 = ${show((safe * 100) / lanes)}%.`],
      };
    },
    hard: (r) => {
      const [first, second] = [pick(r, [50, 60, 70, 80, 90]), pick(r, [50, 60, 80, 90])];
      return {
        text: `Two backup engines must both start. One starts ${first}% of the time, the other ${second}% of the time, and neither affects the other. What is the chance that both start, as a percent?`,
        unit: "percent",
        answer: (first * second) / 100,
        hint: `Imagine 100 tries. The first starts ${first} times. What is ${second}% of ${first}?`,
        steps: [
          `Out of 100 tries, the first engine starts ${first} times.`,
          `The second starts in ${second}% of those: ${first} × ${second} ÷ 100 = ${(first * second) / 100}.`,
          `So the chance is ${(first * second) / 100}%.`,
        ],
      };
    },
  },
];

export const MISSION_LENGTH = 20;

/** Every topic once, then six harder ones. */
export function makeQuestions(seed: number): Question[] {
  const random = seeded(seed);
  const build = (topic: Topic, level: "easy" | "hard"): Question => {
    const draft = topic[level](random);
    return {
      lesson: topic.lesson,
      topic: topic.topic,
      action: topic.action,
      target: /drone/i.test(draft.text) ? "drone" : "rock",
      ...draft,
      answer: tidy(draft.answer),
      tolerance: draft.tolerance ?? 1e-6,
    };
  };
  // Avoid long runs of the same kind of action, so the voyage keeps changing.
  const varied = (topics: Topic[]) => {
    let best = topics;
    let fewest = Infinity;
    for (let attempt = 0; attempt < 30 && fewest > 0; attempt++) {
      const order = shuffle(random, topics);
      const repeats = order.filter((topic, i) => i > 0 && topic.action === order[i - 1].action).length;
      if (repeats < fewest) [best, fewest] = [order, repeats];
    }
    return best;
  };
  const first = varied(TOPICS);
  const last = varied(shuffle(random, TOPICS).slice(0, MISSION_LENGTH - TOPICS.length));
  return [...first.map((topic) => build(topic, "easy")), ...last.map((topic) => build(topic, "hard"))];
}

/** Read what someone typed: 1,200 or −5 or 3/4 or $12 or 40%. Null when it is not a number. */
export function readNumber(text: string): number | null {
  const plain = text
    .replace(/[−–—]/g, "-")
    .replace(/[$%°,\s]/g, "")
    .replace(/[a-z]+$/i, "");
  const parts = /^(-?(?:\d+\.?\d*|\.\d+))(?:\/(\d+\.?\d*))?$/.exec(plain);
  if (!parts) return null;
  const value = parts[2] === undefined ? Number(parts[1]) : Number(parts[1]) / Number(parts[2]);
  return Number.isFinite(value) ? value : null;
}

export const isRight = (question: Question, value: number) =>
  Math.abs(value - question.answer) <= question.tolerance + 1e-9;

/** Where a shot lands compared with the target: 1 is exactly right, less is short, more is long. */
export const reach = ({ answer }: Question, value: number) =>
  1 + Math.min(0.9, Math.max(-0.72, (value - answer) / Math.max(Math.abs(answer), 1)));
