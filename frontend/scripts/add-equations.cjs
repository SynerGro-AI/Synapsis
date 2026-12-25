// "Living Equations": the learner types one equation and the graph draws it.
// The drawing code is in the starter as ordinary, readable Python (matplotlib),
// so any equation works, not only the ones printed in the lesson.
// Idempotent. Run after add-numerical-lab and before add-lesson-concepts.
const fs = require("node:fs");
const path = require("node:path");

const FE = path.join(__dirname, "..", "public", "data", "lessons.json");
const BE = path.join(__dirname, "..", "..", "backend", "Synapsys.Api", "Data", "lessons.json");
const data = JSON.parse(fs.readFileSync(FE, "utf8"));

const phase = {
  id: "math_equations",
  track: "math",
  name: "Living Equations",
  range: "36-37",
  concepts: ["Functions as code", "Curves and zeros", "Repeating a rule", "The Mandelbrot set"],
};

const lessons = [
  {
    id: 722,
    title: "Draw Any Equation",
    description:
      "An equation is a rule: give it a number x and it gives back a number y. Type the rule as code, and the graph draws its curve for you.",
    math: {
      theory:
        "The code already in the editor picks 121 values of x from -3 to 3, asks your rule for each y, and joins the points. x ** 3 means x × x × x. Any rule you type is drawn the same way.",
      problem: "For y = x × x × x − 4 × x, find y when x is 1, 2 and 3: ____, ____, ____",
      expected: [-3, 0, 15],
    },
    starter: `import math
import matplotlib.pyplot as plt

# This draws any rule you give it.
def draw(f):
    xs = []
    ys = []
    for step in range(-60, 61):
        x = step / 20
        xs.append(x)
        ys.append(f(x))
    plt.plot(xs, ys)
    plt.xlabel("x")
    plt.ylabel("y")
    plt.show()
    print(f(1), f(2), f(3))

# Type your equation here:
`,
    hints: ["def f(x):", "    return x ** 3 - 4 * x", "draw(f)"],
  },
  {
    id: 723,
    title: "The Mandelbrot Set",
    description:
      "Take a number, multiply it by itself, add c, and repeat. That one small rule makes one of the best-known pictures in mathematics, and your code will grow it on the graph.",
    math: {
      theory:
        "Every point in the picture is its own number c, with two parts: how far across it is and how far up. (These are called complex numbers.) Each point starts at z = 0 and repeats z × z + c. If the result gets more than 2 away from the center, the point lights up.",
      problem: "Start with z = 0 and c = 1. Work out z × z + c three times, using each result as the next z: ____, ____, ____",
      expected: [1, 2, 5],
    },
    starter: `import matplotlib.pyplot as plt

width = 150
height = 110

# This tries your rule on every point, one step at a time.
def draw(rule):
    z = [[0] * width for row in range(height)]
    picture = [[0] * width for row in range(height)]
    for step in range(1, 31):
        for row in range(height):
            for col in range(width):
                if picture[row][col] == 0:
                    c = complex(col / 50 - 2.2, 1.1 - row / 50)
                    z[row][col] = rule(z[row][col], c)
                    # Too far away: light this point up.
                    if abs(z[row][col]) > 2:
                        picture[row][col] = step
        plt.imshow(picture, cmap="inferno", vmin=0, vmax=15, extent=[-2.2, 0.8, -1.1, 1.1])
        plt.title("Step " + str(step))
        plt.pause(0.05)
    a = rule(0, 1)
    b = rule(a, 1)
    print(a, b, rule(b, 1))

# Type your rule here:
`,
    hints: ["def rule(z, c):", "    return z * z + c", "draw(rule)"],
  },
].map(({ starter, ...lesson }) => ({
  id: lesson.id,
  phase: phase.id,
  title: lesson.title,
  description: lesson.description,
  source:
    "Paul McWhorter (toptechboy.com; Patreon) — coding-education context; mathematics activities authored by Synapsis.",
  kind: "math",
  math: lesson.math,
  featuredComponent: "math",
  circuit: { palette: [], required: [], notes: "" },
  codeTemplate: { language: "python", starter },
  hints: lesson.hints,
  output: { initial: "Run your math program to see the result.", status: "Waiting for your Python..." },
}));

const ids = new Set(lessons.map((lesson) => lesson.id));
data.phases = data.phases.filter((item) => item.id !== phase.id);
data.phases.splice(data.phases.findIndex((item) => item.id === "math_numerical") + 1, 0, phase);
data.lessons = [...data.lessons.filter((lesson) => !ids.has(lesson.id)), ...lessons].sort((a, b) => a.id - b.id);

const serialized = JSON.stringify(data, null, 2) + "\n";
fs.writeFileSync(FE, serialized);
fs.writeFileSync(BE, serialized);
console.log(`Published Living Equations (722-723); catalog now has ${data.lessons.length} lessons.`);
