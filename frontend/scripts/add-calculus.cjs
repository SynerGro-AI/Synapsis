// Idempotently publish single-variable Calculus (lessons 1001-1018).
// Run after add-math-k2-pilot.cjs, which resets the calculus roadmap phases.
const fs = require("fs");
const path = require("path");

const FE = path.join(__dirname, "..", "public", "data", "lessons.json");
const BE = path.join(__dirname, "..", "..", "backend", "Synapsys.Api", "Data", "lessons.json");
const data = JSON.parse(fs.readFileSync(BE, "utf8"));

const phases = {
  calculus_precalc: {
    range: "1-6",
    concepts: ["Functions and inverses", "Roots of polynomials", "Exponentials and logarithms", "Trigonometry", "Sequences and limits", "Coordinate geometry"],
  },
  calculus_differential: {
    range: "7-12",
    concepts: ["Limits", "The derivative", "Power rule", "Chain rule", "Optimization", "Motion and velocity"],
  },
  calculus_integral: {
    range: "13-18",
    concepts: ["Antiderivatives", "Definite integrals", "Fundamental Theorem of Calculus", "Substitution", "Area between curves", "Differential equations"],
  },
  calculus_multivariable: { range: "19-24" },
  calculus_applications: { range: "25-30" },
};
for (const [id, changes] of Object.entries(phases)) {
  const phase = data.phases.find((item) => item.id === id);
  if (!phase) throw new Error(`Missing phase ${id}`);
  Object.assign(phase, changes);
  if (changes.concepts) delete phase.status;
}

const credit =
  "Paul McWhorter (toptechboy.com; Patreon) — coding-education context; calculus activities authored by Synapsis.";

// `expected` is worked out by hand from the mathematics, not copied from a run.
const lessons = [
  {
    phase: "calculus_precalc",
    title: "Functions and Their Inverses",
    description: "A function turns an input into an output. Its inverse runs the process backwards and returns the number you started with.",
    theory: "f(x) = 2x + 3 doubles a number and then adds 3. To undo it, reverse the steps: subtract 3, then divide by 2. So the inverse is (x − 3) / 2. Putting f(x) into the inverse always gives back x.",
    problem: "For f(x) = 2x + 3, find f(5). Then put that result into the inverse (x − 3) / 2: ____, ____",
    expected: [13, 5],
    starter: "def f(x):\n    return 2 * x + 3\n\n# Write the inverse, then print f(5) and the inverse of f(5).\n",
    hints: ["def inverse(x):", "    return (x - 3) / 2", "print(f(5))", "print(inverse(f(5)))"],
  },
  {
    phase: "calculus_precalc",
    title: "Find Where a Curve Crosses Zero",
    description: "The roots of a polynomial are the inputs that make it zero. The quadratic formula finds them for any parabola that crosses the axis.",
    theory: "For ax² + bx + c = 0, the roots are (−b ± √(b² − 4ac)) / (2a). The part under the square root is called the discriminant. If it is positive there are two real roots, if it is zero there is one, and if it is negative there are none.",
    problem: "Find both roots of x² − 5x + 6, smaller one first: ____, ____",
    expected: [2, 3],
    starter: "import math\na = 1\nb = -5\nc = 6\n# Use the quadratic formula. Print the smaller root, then the larger one.\n",
    hints: ["root = math.sqrt(b * b - 4 * a * c)", "print((-b - root) / (2 * a))", "print((-b + root) / (2 * a))"],
  },
  {
    phase: "calculus_precalc",
    title: "Growth and Logarithms",
    description: "Exponential growth multiplies by the same amount every step. A logarithm answers the reverse question: how many steps did it take?",
    theory: "If 100 cells double every hour, there are 100 · 2ᵗ cells after t hours. To find when they reach a target, divide by 100 and take the logarithm: t = log(target / 100) / log(2).",
    problem: "Start with 100 cells that double every hour. How many are there after 5 hours, and how many hours until there are 6400? ____, ____",
    expected: [3200, 6],
    starter: "import math\nstart = 100\n# Print the count after 5 hours, then the hours needed to reach 6400.\n",
    hints: ["print(start * 2 ** 5)", "hours = math.log(6400 / start) / math.log(2)", "print(round(hours, 3))"],
  },
  {
    phase: "calculus_precalc",
    title: "Waves from a Circle",
    description: "As a point travels around a circle, its height rises and falls in a smooth wave. That height is the sine of the angle.",
    theory: "On a circle of radius 1, sin(angle) is the height of the point. It starts at 0, peaks at 1 when the angle is 90°, and reaches −1 at 270°. Python measures angles in radians, so convert first with math.radians.",
    problem: "Find sin of 0°, 30°, 90°, 180° and 270°: ____, ____, ____, ____, ____",
    expected: [0, 0.5, 1, 0, -1],
    starter: "import math\nangles = [0, 30, 90, 180, 270]\n# Print the sine of each angle, rounded to 3 decimals.\n",
    hints: ["for degrees in angles:", "    height = math.sin(math.radians(degrees))", "    print(round(height, 3))"],
  },
  {
    phase: "calculus_precalc",
    title: "Sequences That Settle Down",
    description: "Some lists of numbers creep toward a value without ever reaching it. That value is a limit, the idea all of calculus is built on.",
    theory: "In the sequence n / (n + 1), the top is always one less than the bottom. As n grows, that gap matters less and less, so the values get as close to 1 as you like. We say the limit is 1.",
    problem: "Find n / (n + 1) for n = 1, 4, 9 and 99: ____, ____, ____, ____",
    expected: [0.5, 0.8, 0.9, 0.99],
    starter: "# Print n / (n + 1) for n = 1, 4, 9 and 99.\n",
    hints: ["for n in [1, 4, 9, 99]:", "    print(n / (n + 1))"],
  },
  {
    phase: "calculus_precalc",
    title: "Distance and Midpoint",
    description: "Coordinates turn geometry into arithmetic. Two short formulas give the distance between two points and the point halfway between them.",
    theory: "The distance between two points is √((x₂ − x₁)² + (y₂ − y₁)²), which is the Pythagorean theorem. The midpoint averages the x values and averages the y values.",
    problem: "For (1, 2) and (4, 6), find the distance, then the midpoint's x and y: ____, ____, ____",
    expected: [5, 2.5, 4],
    starter: "import math\nx1 = 1\ny1 = 2\nx2 = 4\ny2 = 6\n# Print the distance, then the midpoint's x and y.\n",
    hints: ["distance = math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)", "print(distance)", "print((x1 + x2) / 2, (y1 + y2) / 2)"],
  },
  {
    phase: "calculus_differential",
    title: "Get Closer: Limits",
    description: "A limit describes where a function is heading, even at a point where the function itself has no value.",
    theory: "At x = 2, (x² − 4) / (x − 2) becomes 0 / 0, which has no value. But everywhere else it simplifies to x + 2, so as x gets close to 2 the result gets close to 4. The limit is 4.",
    problem: "Find (x² − 4) / (x − 2) at x = 1.9, 1.99, 2.01 and 2.1: ____, ____, ____, ____",
    expected: [3.9, 3.99, 4.01, 4.1],
    starter: "# Approach x = 2 from both sides. Print each result rounded to 4 decimals.\n",
    hints: ["for x in [1.9, 1.99, 2.01, 2.1]:", "    value = (x * x - 4) / (x - 2)", "    print(round(value, 4))"],
  },
  {
    phase: "calculus_differential",
    title: "The Derivative as a Limit",
    description: "Draw a line through two points on a curve, then slide the points together. The slope settles on one number: the derivative.",
    theory: "The slope between x and x + h is (f(x + h) − f(x)) / h. For f(x) = x² this works out to exactly 2x + h. As h shrinks to 0 the slope becomes 2x, so the derivative of x² is 2x.",
    problem: "For f(x) = x² at x = 3, find the slope using h = 1, 0.1 and 0.01: ____, ____, ____",
    expected: [7, 6.1, 6.01],
    starter: "def f(x):\n    return x * x\n\nx = 3\n# Print the slope for h = 1, 0.1 and 0.01, rounded to 4 decimals.\n",
    hints: ["for h in [1, 0.1, 0.01]:", "    slope = (f(x + h) - f(x)) / h", "    print(round(slope, 4))"],
  },
  {
    phase: "calculus_differential",
    title: "The Power Rule",
    description: "You do not need a limit every time. The power rule gives the derivative of any power of x in one step.",
    theory: "The derivative of xⁿ is n · xⁿ⁻¹: bring the power down in front, then lower it by one. Take each term separately. For f(x) = x³ − 4x, the derivative is 3x² − 4.",
    problem: "For f(x) = x³ − 4x, find the derivative at x = 2 with the power rule. Then check it with a tiny step, rounded to 3 decimals: ____, ____",
    expected: [8, 8],
    starter: "def f(x):\n    return x ** 3 - 4 * x\n\nx = 2\nh = 0.001\n# Print the power rule answer, then a numerical check.\n",
    hints: ["print(3 * x ** 2 - 4)", "check = (f(x + h) - f(x - h)) / (2 * h)", "print(round(check, 3))"],
  },
  {
    phase: "calculus_differential",
    title: "The Chain Rule",
    description: "When one function sits inside another, multiply their rates of change. This rule is how neural networks learn.",
    theory: "To differentiate (2x + 1)³, take the derivative of the outside, 3(2x + 1)², then multiply by the derivative of the inside, 2. The result is 6(2x + 1)².",
    problem: "For f(x) = (2x + 1)³, find the derivative at x = 1 with the chain rule. Then check it with a tiny step, rounded to 3 decimals: ____, ____",
    expected: [54, 54],
    starter: "def f(x):\n    return (2 * x + 1) ** 3\n\nx = 1\nh = 0.001\n# Print the chain rule answer, then a numerical check.\n",
    hints: ["inside = 2 * x + 1", "print(3 * inside ** 2 * 2)", "check = (f(x + h) - f(x - h)) / (2 * h)", "print(round(check, 3))"],
  },
  {
    phase: "calculus_differential",
    title: "Find the Best Answer",
    description: "Optimization uses the derivative to find the largest or smallest result. The best point is where the slope is zero.",
    theory: "With 40 meters of fence, a rectangle x wide is 20 − x long, so its area is x(20 − x) = 20x − x². The derivative is 20 − 2x. It equals zero at x = 10, where the area stops growing and starts to shrink.",
    problem: "Using 40 meters of fence, which whole-number width gives the largest rectangle, and what is its area? ____, ____",
    expected: [10, 100],
    starter: "best_width = 0\nbest_area = 0\n# Test every width from 1 to 19. Print the best width, then its area.\n",
    hints: ["for x in range(1, 20):", "    area = x * (20 - x)", "    if area > best_area:", "        best_area = area", "        best_width = x", "print(best_width, best_area)"],
  },
  {
    phase: "calculus_differential",
    title: "Speed from Position",
    description: "Velocity is the derivative of position. Follow a ball thrown straight up and watch its velocity pass through zero at the top.",
    theory: "If height is 20t − 5t² meters, velocity is its derivative: 20 − 10t meters per second. Positive means rising, negative means falling, and zero means the ball is at its highest point.",
    problem: "Find the velocity 20 − 10t at t = 0, 1, 2, 3 and 4 seconds: ____, ____, ____, ____, ____",
    expected: [20, 10, 0, -10, -20],
    starter: "# Height is 20t - 5t^2. Print the velocity for t = 0 to 4.\n",
    hints: ["for t in range(5):", "    print(20 - 10 * t)"],
  },
  {
    phase: "calculus_integral",
    title: "Run the Derivative Backwards",
    description: "An antiderivative asks which function has this slope. There is a whole family of answers, and one known point picks out yours.",
    theory: "The derivative of x² is 2x, so an antiderivative of 2x is x² + C. The constant C can be any number because constants have zero slope. If F(0) = 5, then C must be 5.",
    problem: "F has slope 2x and F(0) = 5. Find F(1), F(2) and F(3): ____, ____, ____",
    expected: [6, 9, 14],
    starter: "C = 5\n# F(x) = x*x + C. Print F(1), F(2) and F(3).\n",
    hints: ["for x in range(1, 4):", "    print(x * x + C)"],
  },
  {
    phase: "calculus_integral",
    title: "Measure Area with Rectangles",
    description: "A definite integral is the area under a curve. A few well-placed rectangles already come very close.",
    theory: "Split 0 to 4 into 4 strips of width 1. Use the curve's height at the middle of each strip, then add up the areas. The exact area under x² from 0 to 4 is 4³ / 3. Using more strips brings the sum closer to it.",
    problem: "Estimate the area under x² from 0 to 4 with 4 middle-height rectangles, then give the exact area 64 / 3 rounded to 3 decimals: ____, ____",
    expected: [21, 21.333],
    starter: "strips = 4\nwidth = 4 / strips\narea = 0\n# Add each rectangle's area. Print the estimate, then the exact area.\n",
    hints: ["for i in range(strips):", "    middle = (i + 0.5) * width", "    area = area + middle ** 2 * width", "print(area)", "print(round(64 / 3, 3))"],
  },
  {
    phase: "calculus_integral",
    title: "The Fundamental Theorem",
    description: "Derivatives and integrals undo each other. That turns a long sum into one subtraction.",
    theory: "If F is an antiderivative of f, the area under f from a to b is F(b) − F(a). For f(x) = 2x, F(x) = x². From 1 to 3 the area is 9 − 1. Adding up hundreds of thin rectangles gives the same answer the slow way.",
    problem: "Find the area under 2x from 1 to 3 using F(3) − F(1). Then check it by adding 200 thin rectangles, rounded to 3 decimals: ____, ____",
    expected: [8, 8],
    starter: "def F(x):\n    return x * x\n\nwidth = 0.01\ntotal = 0\n# Print F(3) - F(1), then add 200 rectangles from x = 1 to 3.\n",
    hints: ["print(F(3) - F(1))", "for i in range(200):", "    x = 1 + (i + 0.5) * width", "    total = total + 2 * x * width", "print(round(total, 3))"],
  },
  {
    phase: "calculus_integral",
    title: "Integrate by Substitution",
    description: "Substitution is the chain rule in reverse. Rename the inside of a function and a hard integral turns into an easy one.",
    theory: "To integrate 2x(x² + 1)² from 0 to 1, let u = x² + 1. Its derivative is 2x, so the integral becomes u² with u running from 1 to 2. The answer is 2³/3 − 1³/3 = 7/3.",
    problem: "Find the integral of 2x(x² + 1)² from 0 to 1 by substitution. Then check it with 1000 rectangles. Round both to 3 decimals: ____, ____",
    expected: [2.333, 2.333],
    starter: "n = 1000\nwidth = 1 / n\ntotal = 0\n# Print the substitution answer, then the numerical check.\n",
    hints: ["print(round(2 ** 3 / 3 - 1 ** 3 / 3, 3))", "for i in range(n):", "    x = (i + 0.5) * width", "    total = total + 2 * x * (x ** 2 + 1) ** 2 * width", "print(round(total, 3))"],
  },
  {
    phase: "calculus_integral",
    title: "Area Between Two Curves",
    description: "To find the space trapped between two curves, integrate the top one minus the bottom one.",
    theory: "Between x = 0 and x = 1, the line y = x is above the curve y = x². The gap at each point is x − x². Its antiderivative is x²/2 − x³/3, so the area is 1/2 − 1/3 = 1/6.",
    problem: "Find the area between y = x and y = x² from 0 to 1, rounded to 4 decimals: ____",
    expected: [0.1667],
    starter: "n = 1000\nwidth = 1 / n\narea = 0\n# Add up (top - bottom) * width for each strip, then print the area.\n",
    hints: ["for i in range(n):", "    x = (i + 0.5) * width", "    area = area + (x - x ** 2) * width", "print(round(area, 4))"],
  },
  {
    phase: "calculus_integral",
    title: "Predict the Future with a Rate",
    description: "A differential equation tells you how fast something changes. Step forward a little at a time and the future appears.",
    theory: "Suppose a population grows at half its own size each year: rate = 0.5 · y. Euler's method adds one step of growth at a time: new y = y + rate · step. Smaller steps are more accurate. The exact value after 3 years is about 448, so one-year steps come out too low.",
    problem: "Start with y = 100 and rate 0.5 · y. Take three one-year steps and find y after each: ____, ____, ____",
    expected: [150, 225, 337.5],
    starter: "y = 100\nstep = 1\n# Take three Euler steps, printing y after each one.\n",
    hints: ["for year in range(3):", "    y = y + 0.5 * y * step", "    print(y)"],
  },
].map(({ phase, title, description, theory, problem, expected, starter, hints }, index) => {
  if (problem.split("____").length - 1 !== expected.length) throw new Error(`Blank count mismatch in "${title}"`);
  return {
    id: 1001 + index,
    phase,
    title,
    description,
    source: credit,
    kind: "math",
    math: { theory, problem, expected },
    featuredComponent: "math",
    circuit: { palette: [], required: [], notes: "" },
    codeTemplate: { language: "python", starter },
    hints,
    output: { initial: "Run your calculus program to see the result.", status: "Waiting for your Python..." },
  };
});

data.lessons = [...data.lessons.filter((item) => item.id < 1001 || item.id > 1018), ...lessons].sort((a, b) => a.id - b.id);

const serialized = JSON.stringify(data, null, 2) + "\n";
fs.writeFileSync(FE, serialized);
fs.writeFileSync(BE, serialized);
console.log(`Published Calculus lessons 1001-1018; catalog now has ${data.lessons.length} lessons.`);
