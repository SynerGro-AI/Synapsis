// Idempotently publish Grades 9-12 math (lessons 621-637).
// Run after add-math-6-8 and before add-lesson-concepts.
const fs = require("node:fs");
const path = require("node:path");

const FE = path.join(__dirname, "..", "public", "data", "lessons.json");
const BE = path.join(__dirname, "..", "..", "backend", "Synapsys.Api", "Data", "lessons.json");
const data = JSON.parse(fs.readFileSync(BE, "utf8"));

const phase = data.phases.find((item) => item.id === "math_9_12");
if (!phase) throw new Error("Missing phase math_9_12");
delete phase.status;

// `expected` is worked out by hand from the mathematics, not copied from a run.
const lessons = [
  {
    title: "Two Unknowns, Two Clues",
    description:
      "A group buys 10 tickets for $62. Adults pay $8 and children pay $5. Neither clue is enough alone, but together they tell you exactly how many of each.",
    theory:
      "Call the numbers a and c. The clues are a + c = 10 and 8a + 5c = 62. Multiply the first clue by 5 to get 5a + 5c = 50, then subtract it from the second. The c disappears and leaves 3a = 12.",
    problem: "10 tickets cost $62. Adults pay $8 and children pay $5. How many adults, and how many children? ____, ____",
    expected: [4, 6],
    starter: "# Take 5 times the first clue from the second, then find the adults and the children.\n",
    hints: ["left_over = 62 - 5 * 10", "adults = left_over / 3", "print(adults)", "print(10 - adults)"],
  },
  {
    title: "Break a Quadratic Apart",
    description:
      "x² + 7x + 12 looks like one piece, but it is really two simple brackets multiplied together. Finding them is called factoring.",
    theory:
      "Multiply out (x + p)(x + q) and you get x² + (p + q)x + pq. So for x² + 7x + 12, look for two numbers that add up to 7 and multiply to 12. If one is p, the other must be 7 − p. In code, == asks \"are these equal?\"",
    problem: "Find the two numbers that make x² + 7x + 12 = (x + ____)(x + ____), smaller one first.",
    expected: [3, 4],
    starter: "# Try each p from 1 to 6. Print it if p and 7 - p multiply to 12.\n",
    hints: ["for p in range(1, 7):", "    if p * (7 - p) == 12:", "        print(p)"],
  },
  {
    title: "Money That Grows on Itself",
    description:
      "With compound interest you earn interest on your interest too. The growth starts slowly and then speeds up.",
    theory:
      "Growing by 10% means keeping the 100% you have and adding 10% more, which is the same as multiplying by 1.1. Do that every year and you multiply by 1.1 again and again. This is called exponential growth.",
    problem: "You save $100 at 10% a year. How much is there after 1, 2, 3, 4 and 5 years, to 2 decimal places? ____, ____, ____, ____, ____",
    expected: [110, 121, 133.1, 146.41, 161.05],
    starter: "money = 100\n# Grow the money by 10% each year for 5 years, and print it each time.\n",
    hints: ["for year in range(1, 6):", "    money = money * 1.1", "    print(round(money, 2))"],
  },
  {
    title: "Move a Curve",
    description:
      "Every parabola of this kind is the plain curve y = x², picked up and put down somewhere else. Two numbers say where.",
    theory:
      "In y = (x − 2)² + 1, the + 1 lifts the curve up by 1. The − 2 inside the bracket moves it 2 to the right, because x now has to be 2 bigger to give the same result as before.",
    problem: "For y = (x − 2)² + 1, find y when x is 1, 2 and 3: ____, ____, ____",
    expected: [2, 1, 2],
    starter: `import matplotlib.pyplot as plt

# This draws y = x * x, then your curve, on the same graph.
def draw(f):
    xs = [step / 10 for step in range(-20, 51)]
    plt.plot(xs, [x ** 2 for x in xs])
    plt.plot(xs, [f(x) for x in xs])
    plt.ylim(-1, 10)
    plt.show()
    print(f(1), f(2), f(3))

`,
    hints: ["def f(x):", "    return (x - 2) ** 2 + 1", "draw(f)"],
  },
  {
    title: "Which Coupon First?",
    description:
      "You have two coupons: $10 off and 20% off. Does it matter which one the store uses first? Treat each coupon as a function and find out.",
    theory:
      "A function takes a number in and gives a number back. Putting one function's answer into another is called composition. percent_off(ten_off(60)) works from the inside out: first $10 off, then 20% off. Taking 20% off leaves 80%, so multiply by 0.8.",
    problem: "A coat costs $60. What do you pay with $10 off first, and what do you pay with 20% off first? ____, ____",
    expected: [40, 38],
    starter: "def ten_off(price):\n    return price - 10\n\n# Write the 20% coupon, then try the coupons in both orders on $60.\n",
    hints: [
      "def percent_off(price):",
      "    return price * 0.8",
      "print(percent_off(ten_off(60)))",
      "print(ten_off(percent_off(60)))",
    ],
  },
  {
    title: "Angles in Any Shape",
    description:
      "The angles of every triangle add up to 180°. That one fact is enough to work out the total for a shape with any number of sides.",
    theory:
      "Pick one corner and draw straight lines to the other corners. A shape with n sides splits into n − 2 triangles, and each triangle holds 180°. So the angles add up to (n − 2) × 180°.",
    problem: "What do the angles add up to in a shape with 3, 4, 5 and 6 sides? ____, ____, ____, ____",
    expected: [180, 360, 540, 720],
    starter: "# Print the angle total for shapes with 3, 4, 5 and 6 sides.\n",
    hints: ["for sides in [3, 4, 5, 6]:", "    print((sides - 2) * 180)"],
  },
  {
    title: "A Pattern Is Not a Proof",
    description:
      "Put 0, 1, 2, 3 and so on into n² + n + 41 and you get prime numbers, one after another. Does that go on forever? Let the computer hunt for a failure.",
    theory:
      "A prime number can only be divided evenly by 1 and itself. Checking examples can never prove that something is always true, but a single failure proves that it is not. That failure is called a counterexample.",
    problem: "What is the first n that makes n² + n + 41 not prime, and what number does it make? ____, ____",
    expected: [40, 1681],
    starter: `# This checks whether a number is prime.
def is_prime(number):
    divisor = 2
    while divisor * divisor <= number:
        if number % divisor == 0:
            return False
        divisor = divisor + 1
    return True

n = 0
# Keep going while the result is prime. Then print n and the number it makes.
`,
    hints: ["while is_prime(n * n + n + 41):", "    n = n + 1", "print(n, n * n + n + 41)"],
  },
  {
    title: "Measure a Tree with Its Shadow",
    description:
      "You cannot reach the top of a tall tree, but you can measure its shadow. Compare it with your own shadow and you have the height.",
    theory:
      "At the same moment, the sun shines on you and the tree at the same angle. So you and your shadow make a triangle with exactly the same shape as the tree and its shadow. Triangles like that are called similar, and all their sides grow by the same scale.",
    problem: "You are 6 feet tall with a 4-foot shadow. The tree's shadow is 30 feet. How many times bigger is it, and how many feet tall is the tree? ____, ____",
    expected: [7.5, 45],
    starter: "# Compare the shadows to find the scale, then use it on your height.\n",
    hints: ["scale = 30 / 4", "print(scale)", "print(6 * scale)"],
  },
  {
    title: "How Many Cones Fill a Can?",
    description:
      "A cone and a can have the same width and the same height. Find the volume of each, and see how many cones of water it takes to fill the can.",
    theory:
      "The can is a stack of circles, so its volume is the area of the circle times the height: π × radius² × height. A cone of the same width and height holds exactly one third of that.",
    problem: "A can has a radius of 3 cm and a height of 10 cm. Find its volume, then the volume of a cone that fits it, to 1 decimal place: ____, ____",
    expected: [282.7, 94.2],
    starter: "import math\nradius = 3\nheight = 10\n# Print the volume of the can, then the volume of the cone.\n",
    hints: ["can = math.pi * radius ** 2 * height", "print(round(can, 1))", "print(round(can / 3, 1))"],
  },
  {
    title: "Measure a Building from the Ground",
    description:
      "Stand back from a building, measure how far away you are and how steeply you look up at the top. Trigonometry turns those two numbers into the height.",
    theory:
      "The ground, the building and your line of sight make a right triangle. The tangent of the angle is the height divided by the distance. So height = distance × tan(angle). Python measures angles in radians, so math.radians changes degrees first.",
    problem: "From a point on the ground 50 meters away, you look up at 30° to see the top. How many meters tall is the building, to 1 decimal place? ____",
    expected: [28.9],
    starter: `import math
import matplotlib.pyplot as plt
away = 50
angle = 30
plt.axis("equal")
# Find the height, draw the triangle, then print the height.
`,
    hints: [
      "height = away * math.tan(math.radians(angle))",
      "plt.plot([0, away, away, 0], [0, 0, height, 0])",
      "plt.show()",
      "print(round(height, 1))",
    ],
  },
  {
    title: "Ride the Ferris Wheel",
    description:
      "Your height on a Ferris wheel goes up and down in a smooth wave. The cosine function describes it, because it comes from a turning circle.",
    theory:
      "The wheel's center is 12 meters up and its radius is 10 meters. You get on at the bottom. After turning through an angle, your height is 12 − 10 × cos(angle). The 12 is the middle of the wave, and the 10 is how far it swings each way.",
    problem: "How many meters up are you after turning 0°, 90°, 180°, 270° and 360°? ____, ____, ____, ____, ____",
    expected: [2, 12, 22, 12, 2],
    starter: "import math\n# Print the height at each quarter turn of the wheel.\n",
    hints: ["for angle in [0, 90, 180, 270, 360]:", "    print(round(12 - 10 * math.cos(math.radians(angle))))"],
  },
  {
    title: "When There Is No Square Corner",
    description:
      "The Pythagorean theorem only works when a triangle has a square corner. The law of cosines works for every triangle.",
    theory:
      "For sides a and b with an angle between them, c² = a² + b² − 2ab × cos(angle). The first part is the Pythagorean theorem. The last part corrects it for a corner that is wider or narrower than 90°.",
    problem: "Two straight roads leave a town 60° apart. One goes 5 km and the other goes 8 km. How many km apart are their ends? ____",
    expected: [7],
    starter: "import math\na = 5\nb = 8\nangle = 60\n# Find the cosine, then the third side.\n",
    hints: ["cosine = math.cos(math.radians(angle))", "c = math.sqrt(a ** 2 + b ** 2 - 2 * a * b * cosine)", "print(round(c, 2))"],
  },
  {
    title: "How Unusual Is That Score?",
    description:
      "You got 80 on one test and 85 on another. Which was the better result? It depends on how everyone else did.",
    theory:
      "The standard deviation measures how far scores usually are from the mean. Subtract the mean from your score and divide by the standard deviation. The answer is called a z-score: how many standard deviations above or below the mean you are.",
    problem: "Test 1: you got 80, the mean was 70, the standard deviation was 5. Test 2: you got 85, the mean was 80, the standard deviation was 10. Find both z-scores: ____, ____",
    expected: [2, 0.5],
    starter: "# Print the z-score for each test: (score - mean) / standard deviation.\n",
    hints: ["print((80 - 70) / 5)", "print((85 - 80) / 10)"],
  },
  {
    title: "The Best Line Through the Dots",
    description:
      "Real measurements never line up perfectly. The line of best fit runs through the middle of them, so you can see the trend and make a prediction.",
    theory:
      "The slope is how much the scores change along with the hours, divided by how spread out the hours are. The best line always passes through the point (mean hours, mean score), and that tells you where it starts.",
    problem: "Five students studied 1, 2, 3, 4 and 5 hours and scored 50, 60, 60, 70 and 80. Find the slope of the best line, then its score at 0 hours: ____, ____",
    expected: [7, 43],
    starter: `import matplotlib.pyplot as plt

hours = [1, 2, 3, 4, 5]
scores = [50, 60, 60, 70, 80]
mean_hours = sum(hours) / 5
mean_score = sum(scores) / 5

# together: do hours and scores rise together?  spread: how spread out are the hours?
together = 0
spread = 0
for i in range(5):
    together = together + (hours[i] - mean_hours) * (scores[i] - mean_score)
    spread = spread + (hours[i] - mean_hours) ** 2

# This draws the dots and your line.
def draw(slope, start):
    plt.scatter(hours, scores)
    plt.plot(hours, [start + slope * h for h in hours])
    plt.xlabel("hours studied")
    plt.ylabel("score")
    plt.show()

`,
    hints: ["slope = together / spread", "start = mean_score - slope * mean_hours", "print(slope)", "print(start)", "draw(slope, start)"],
  },
  {
    title: "Do Two People Share a Birthday?",
    description:
      "There are 365 days in a year, so you might think you need a huge crowd before two people share a birthday. The answer surprises almost everyone.",
    theory:
      "Work out the opposite first: the chance that everyone's birthday is different. The first person can have any day. The next has 364 days left out of 365, the next 363, and so on. Multiply those chances, then subtract from 1.",
    problem: "In a class of 23 people, what is the chance that at least two share a birthday, to 3 decimal places? ____",
    expected: [0.507],
    starter: "different = 1\n# Multiply in the chance for each of the 23 people. Then print 1 minus the result.\n",
    hints: ["for person in range(23):", "    different = different * (365 - person) / 365", "print(round(1 - different, 3))"],
  },
  {
    title: "The 1 to 100 Shortcut",
    description:
      "Adding every number from 1 to 100 by hand takes a long time. One clever idea does it in a single step, and it works for any last number.",
    theory:
      "Write the numbers forwards, and write them backwards underneath. Every pair adds up to 101, and there are 100 pairs. That counts everything twice, so the total is 100 × 101 ÷ 2. For any last number n, it is n × (n + 1) ÷ 2.",
    problem: "Add 1 + 2 + 3 + … + 100 the long way, then with 100 × 101 ÷ 2: ____, ____",
    expected: [5050, 5050],
    starter: "total = 0\n# Add up every number from 1 to 100 and print the total. Then print the shortcut.\n",
    hints: ["for number in range(1, 101):", "    total = total + number", "print(total)", "print(100 * 101 / 2)"],
  },
  {
    title: "Count Like a Computer",
    description:
      "A computer writes every number using only 0 and 1. This is called binary, and you can read it once you know what each place is worth.",
    theory:
      "In everyday numbers the places are worth 1, 10, 100 and so on. In binary they are worth 1, 2, 4 and 8, doubling each time. To find the digit in a place, divide by what it is worth, drop the remainder, and check whether the result is odd (1) or even (0).",
    problem: "Write 13 in binary. What are the digits in the 8, 4, 2 and 1 places? ____, ____, ____, ____",
    expected: [1, 1, 0, 1],
    starter: "number = 13\n# Print the binary digit in the 8, 4, 2 and 1 places.\n",
    hints: ["for place in [8, 4, 2, 1]:", "    print(number // place % 2)"],
  },
].map(({ title, description, theory, problem, expected, starter, hints }, index) => ({
  id: 621 + index,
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
console.log(`Published Grades 9-12 math (621-${620 + lessons.length}); catalog now has ${data.lessons.length} lessons.`);
