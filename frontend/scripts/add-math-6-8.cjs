// Idempotently publish Grades 6-8 math (lessons 601-614).
// Run after add-equations and before add-lesson-concepts. The ids sort before the
// university lessons, so this is where a learner opening Math starts.
const fs = require("node:fs");
const path = require("node:path");

const FE = path.join(__dirname, "..", "public", "data", "lessons.json");
const BE = path.join(__dirname, "..", "..", "backend", "Synapsys.Api", "Data", "lessons.json");
const data = JSON.parse(fs.readFileSync(BE, "utf8"));

const phase = data.phases.find((item) => item.id === "math_6_8");
if (!phase) throw new Error("Missing phase math_6_8");
delete phase.status;
// Grades 3-5 is not open yet, so nothing can be required first.
delete phase.prerequisites;

// `expected` is worked out by hand from the mathematics, not copied from a run.
const lessons = [
  {
    title: "Which Is the Better Buy?",
    description:
      "Two boxes, two sizes, two prices. To compare them fairly, work out what one ounce costs in each. That is called the unit price.",
    theory:
      "Divide the price by the number of ounces, and you get the cost of 1 ounce. The box with the lower unit price gives you more for your money. In code, / means divide, and print shows the answer on the screen.",
    problem: "A 12-ounce box costs $3. A 20-ounce box costs $4. How many dollars does 1 ounce cost in each box? ____, ____",
    expected: [0.25, 0.2],
    starter: "# Print the cost of 1 ounce from the small box, then from the big box.\n",
    hints: ["print(3 / 12)", "print(4 / 20)"],
  },
  {
    title: "Mix the Same Green",
    description:
      "To make one shade of green, you mix 2 cups of blue paint with 3 cups of yellow. A ratio tells you how to make more without changing the color.",
    theory:
      "The ratio of blue to yellow is 2 to 3. For any amount of blue, multiply by 3 and divide by 2 to get the yellow. In code, * means multiply.",
    problem: "How many cups of yellow go with 2, 4, 6 and 8 cups of blue? ____, ____, ____, ____",
    expected: [3, 6, 9, 12],
    starter: "# Print the yellow paint needed for 2, 4, 6 and 8 cups of blue.\n",
    hints: ["for blue in [2, 4, 6, 8]:", "    print(blue * 3 / 2)"],
  },
  {
    title: "25% Off",
    description:
      "Percent means \"out of 100\". A sale sign tells you what part of the price to take off, and one line of code turns that into dollars.",
    theory:
      "25% is 25 out of every 100. To find 25% of a price, multiply the price by 25 and divide by 100. That is the discount. Take it away from the price to see what you pay.",
    problem: "A $40 game is 25% off. How many dollars do you save, and how many do you pay? ____, ____",
    expected: [10, 30],
    starter: "price = 40\npercent = 25\n# Print the money you save, then the price you pay.\n",
    hints: ["discount = price * percent / 100", "print(discount)", "print(price - discount)"],
  },
  {
    title: "Below Zero",
    description:
      "Numbers do not stop at zero. Negative numbers count the other way, like the temperature on a freezing night.",
    theory:
      "Adding a positive number moves you up, and adding a negative number moves you down. So a fall of 7 degrees is written as adding −7.",
    problem: "The temperature is −6 degrees. It rises 10 degrees, then falls 7. What is it at the start, after the rise, and after the fall? ____, ____, ____",
    expected: [-6, 4, -3],
    starter: "temperature = -6\n# Print the temperature at the start, after it rises 10, and after it falls 7.\n",
    hints: ["for change in [0, 10, -7]:", "    temperature = temperature + change", "    print(temperature)"],
  },
  {
    title: "Decimals That Never End",
    description:
      "Every fraction can be written as a decimal. Some decimals stop after a few digits, and others repeat forever.",
    theory:
      "A fraction is a division: 3/8 means 3 ÷ 8. In code, round(number, 3) keeps 3 digits after the decimal point, which helps when a decimal never ends.",
    problem: "Write 3/8, 1/3 and 2/11 as decimals with 3 digits after the point: ____, ____, ____",
    expected: [0.375, 0.333, 0.182],
    starter: "# Print 3/8, then 1/3 and 2/11 rounded to 3 decimal places.\n",
    hints: ["print(3 / 8)", "print(round(1 / 3, 3))", "print(round(2 / 11, 3))"],
  },
  {
    title: "Which Goes First?",
    description:
      "The same numbers can give different answers if you do the steps in a different order. Math has one agreed order, and your computer follows it too.",
    theory:
      "Brackets go first, then powers, then multiply and divide, and last add and subtract. In code, ** means \"to the power of\", so 3 ** 2 is 3 × 3.",
    problem: "Work out 2 + 3 × 4, then (2 + 3) × 4, then 2 × 3²: ____, ____, ____",
    expected: [14, 20, 18],
    starter: "# Print 2 + 3 x 4, then (2 + 3) x 4, then 2 x 3 squared.\n",
    hints: ["print(2 + 3 * 4)", "print((2 + 3) * 4)", "print(2 * 3 ** 2)"],
  },
  {
    title: "Find the Mystery Number",
    description:
      "An equation can hide a number behind a letter. Undo each step in reverse and the number comes out.",
    theory:
      "In 3x + 4 = 19, x was multiplied by 3 and then 4 was added. Undo the last step first: take away 4, then divide by 3. Put your answer back into 3x + 4 to check it.",
    problem: "Solve 3x + 4 = 19 for x. Then put your x into 3x + 4 to check: ____, ____",
    expected: [5, 19],
    starter: "# Undo the steps to find x. Print x, then check it in 3x + 4.\n",
    hints: ["x = (19 - 4) / 3", "print(x)", "print(3 * x + 4)"],
  },
  {
    title: "The Taxi Fare",
    description:
      "A taxi charges $3 to start and $2 for every mile. When something grows by the same amount each time, its graph is a straight line.",
    theory:
      "The fare is 3 + 2 × miles. The 3 is where the line starts, and the 2 is how much it climbs for each mile. That climb is called the slope.",
    problem: "What is the fare for 0, 1, 2, 3, 4 and 5 miles? ____, ____, ____, ____, ____, ____",
    expected: [3, 5, 7, 9, 11, 13],
    starter: "# Print the fare for each whole number of miles from 0 to 5.\n",
    hints: ["for miles in range(6):", "    print(3 + 2 * miles)"],
  },
  {
    title: "When Do Two Plans Cost the Same?",
    description:
      "Plan A costs $12 to join and $2 a visit. Plan B is free to join but costs $6 a visit. Draw both, and the place where the lines cross settles it.",
    theory:
      "Plan A costs 12 + 2x for x visits, and plan B costs 6x. They cost the same when 12 + 2x = 6x. Take 2x from both sides to get 12 = 4x, then divide by 4.",
    problem: "After how many visits do the plans cost the same, and how many dollars is that? ____, ____",
    expected: [3, 18],
    starter: `import matplotlib.pyplot as plt

# This draws both plans and finds where they cost the same.
def draw(a, b):
    visits = [0, 1, 2, 3, 4, 5, 6]
    plt.plot(visits, [a(x) for x in visits])
    plt.plot(visits, [b(x) for x in visits])
    plt.xlabel("visits")
    plt.ylabel("dollars")
    plt.show()
    for x in visits:
        if a(x) == b(x):
            print(x, a(x))

`,
    hints: ["def plan_a(x):", "    return 12 + 2 * x", "def plan_b(x):", "    return 6 * x", "draw(plan_a, plan_b)"],
  },
  {
    title: "Is a Bigger Pizza a Better Deal?",
    description:
      "A 20-inch pizza is twice as wide as a 10-inch pizza. Find the area of each one to see how much more pizza you really get.",
    theory:
      "The area of a circle is π × radius × radius. The radius is half the width, and π (pi) is about 3.14. In code, math.pi is π and radius ** 2 is radius × radius.",
    problem: "Find the area of a pizza with a radius of 5 inches, then 10 inches, to 1 decimal place: ____, ____",
    expected: [78.5, 314.2],
    starter: "import math\n# Print the area for a radius of 5, then a radius of 10.\n",
    hints: ["for radius in [5, 10]:", "    print(round(math.pi * radius ** 2, 1))"],
  },
  {
    title: "How Tall Is the Pole?",
    description:
      "A 13-foot wire runs from the top of a flagpole to the ground, 5 feet from the pole. You can work out the height without climbing it.",
    theory:
      "The pole, the ground and the wire make a triangle with a square corner. In any triangle like that, side² + side² = longest side². So height² = 13² − 5², and the square root turns height² back into height.",
    problem: "The wire is 13 feet long and meets the ground 5 feet from the pole. How many feet tall is the pole? ____",
    expected: [12],
    starter: `import math
import matplotlib.pyplot as plt
wire = 13
ground = 5
plt.axis("equal")
# Find the height, draw the triangle, then print the height.
`,
    hints: [
      "height = math.sqrt(wire ** 2 - ground ** 2)",
      "plt.plot([0, ground, 0, 0], [0, 0, height, 0])",
      "plt.show()",
      "print(height)",
    ],
  },
  {
    title: "Turn a Shape",
    description:
      "A rule for one corner can move a whole shape. Your rule will spin a triangle a quarter turn, and the graph shows it before and after.",
    theory:
      "A point is written (x, y): how far across, then how far up. A quarter turn to the left around the center (0, 0) sends every point (x, y) to (−y, x).",
    problem: "Turn the corner (4, 1) a quarter turn to the left around (0, 0). Where does it land? ____, ____",
    expected: [-1, 4],
    starter: `import matplotlib.pyplot as plt

# This draws a triangle, then draws it again after your rule moves each corner.
def draw(move):
    xs = [1, 4, 4, 1]
    ys = [1, 1, 3, 1]
    new_xs = []
    new_ys = []
    for i in range(len(xs)):
        x, y = move(xs[i], ys[i])
        new_xs.append(x)
        new_ys.append(y)
    plt.axis("equal")
    plt.plot(xs, ys)
    plt.plot(new_xs, new_ys)
    # The center of the turn:
    plt.plot([0], [0], "wo")
    plt.show()
    print(new_xs[1], new_ys[1])

`,
    hints: ["def move(x, y):", "    return -y, x", "draw(move)"],
  },
  {
    title: "One Unusual Number",
    description:
      "\"Average\" can mean two different things. The mean shares everything out equally, and the median is the one in the middle. One unusual number can pull them far apart.",
    theory:
      "For the mean, add all the numbers and divide by how many there are. For the median, put them in order and take the middle one. In code, sum adds, len counts and sorted puts them in order.",
    problem: "Five friends take 3, 28, 2, 4 and 3 minutes to walk to school. Find the mean, then the median: ____, ____",
    expected: [8, 3],
    starter: "times = [3, 28, 2, 4, 3]\n# Print the mean, then the median.\n",
    hints: ["print(sum(times) / len(times))", "ordered = sorted(times)", "print(ordered[2])"],
  },
  {
    title: "Why Two Dice Love 7",
    description:
      "Roll two dice and add them. Some totals come up more often than others, and you can find out why by counting.",
    theory:
      "Two dice can land in 6 × 6 = 36 ways, and each way is equally likely. The chance of a total is the number of ways to make it, out of 36. The code above your lines counts the ways by trying every pair.",
    problem: "How many ways can two dice add up to 5, 6, 7, 8 and 9? ____, ____, ____, ____, ____",
    expected: [4, 5, 6, 5, 4],
    starter: `# This tries all 36 pairs and counts the ones that make the total.
def ways(total):
    count = 0
    for first in range(1, 7):
        for second in range(1, 7):
            if first + second == total:
                count = count + 1
    return count

# Print the number of ways to make each total from 5 to 9.
`,
    hints: ["for total in range(5, 10):", "    print(ways(total))"],
  },
].map(({ title, description, theory, problem, expected, starter, hints }, index) => ({
  id: 601 + index,
  phase: phase.id,
  title,
  description,
  source:
    "Paul McWhorter (toptechboy.com; Patreon) — coding-education context; mathematics activities authored by Synapsis.",
  kind: "math",
  math: { theory, problem, expected },
  featuredComponent: "math",
  circuit: { palette: [], required: [], notes: "" },
  codeTemplate: { language: "python", starter: `${starter}# Type your code here:\n` },
  hints,
  output: { initial: "Run your math program to see the result.", status: "Waiting for your Python..." },
}));

data.lessons = [...data.lessons.filter((lesson) => lesson.phase !== phase.id), ...lessons].sort((a, b) => a.id - b.id);

const serialized = JSON.stringify(data, null, 2) + "\n";
fs.writeFileSync(FE, serialized);
fs.writeFileSync(BE, serialized);
console.log(`Published Grades 6-8 math (601-${600 + lessons.length}); catalog now has ${data.lessons.length} lessons.`);
