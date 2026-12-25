// Idempotently add the teaching text to every math, calculus and science lesson.
// Run last: the other authoring scripts rewrite these lessons without it.
//
// Each entry: why it works, where it is used, what each line to type does (one
// per hint, in order), and what the learner's own result shows.
const fs = require("fs");
const path = require("path");
const examples = require("./lesson-examples.cjs");

const FE = path.join(__dirname, "..", "public", "data", "lessons.json");
const BE = path.join(__dirname, "..", "..", "backend", "Synapsys.Api", "Data", "lessons.json");

const concepts = {
  // ---------- Grades 6-8 ----------
  601: {
    why: "The boxes hold different amounts, so their prices alone cannot tell you which is cheaper. Dividing shares the price out equally over every ounce. Now both numbers describe the same thing, one ounce, and you can compare them.",
    use: "Many stores print the unit price on the shelf label. The same idea, an amount for one of something, gives you miles per hour and pay per hour.",
    lines: [
      "Divide the small box's price by its ounces and show the answer.",
      "Do the same for the big box.",
    ],
    learned: "One ounce costs 25 cents in the small box and 20 cents in the big box. The big box is the better buy, even though you pay $1 more for it. Bigger is not always cheaper, so it is worth checking.",
  },
  602: {
    why: "3 ÷ 2 is 1.5, so every cup of blue needs 1.5 cups of yellow. That number stays the same however much you make, and that is why the color stays the same too. If you added 2 extra cups of each instead, the mix would change and so would the green.",
    use: "Cooks use ratios to make a recipe bigger, and maps use them to turn inches into miles.",
    lines: [
      "Give blue the values 2, 4, 6 and 8, one at a time.",
      "Work out the yellow for this amount of blue and print it. Each number becomes a dot on the graph.",
    ],
    learned: "The dots make a straight line, and each step adds 3. When the blue doubled from 4 to 8, the yellow doubled too, from 6 to 12.",
  },
  603: {
    why: "Think of the $40 as four $10 bills. 25% is 25 out of 100, which is the same as 1 out of 4, so you keep one of the four bills. The rule price × percent ÷ 100 does the same thing for any price and any percent.",
    use: "Sales, tips, sales tax, test scores and the battery level on a phone are all percents.",
    lines: [
      "Find 25% of the price and store it under the name discount.",
      "Show how much you save.",
      "Take the discount away from the price and show what is left to pay.",
    ],
    learned: "You save $10 and pay $30. A second 25% off would not take off another $10. It would be 25% of $30, which is $7.50, because the percent is always taken from the price you have now.",
  },
  604: {
    why: "Picture a thermometer. Zero is just a mark that you pass on the way. Starting at −6, the first 6 degrees of the rise bring you to 0, and the other 4 take you above it.",
    use: "Negative numbers show temperatures below zero, places below sea level, and money that is owed.",
    lines: [
      "Go through the three changes: none, up 10, then down 7.",
      "Add this change to the temperature. Adding −7 makes it go down.",
      "Show the new temperature. The spaces keep this line inside the loop, so it runs all three times.",
    ],
    learned: "Falling 7 is the same as adding −7. From 4, the first 4 degrees take you down to 0, and the other 3 take you to −3. You can see the line cross zero on the graph.",
  },
  605: {
    why: "Long division leaves a remainder at every step. If the remainder reaches 0, the decimal stops. If you get a remainder you have already seen, the same digits start over and repeat forever. With 1 ÷ 3 the remainder is 1 every time, so you get 3 after 3 after 3.",
    use: "If three people split $10, each pays $3.33 and one cent is left over. Computers also have to cut off decimals that never end, which is why tiny rounding errors sometimes show up.",
    lines: [
      "Divide 3 by 8. This decimal stops, so it needs no rounding.",
      "Divide 1 by 3 and keep 3 digits after the point.",
      "Divide 2 by 11 and keep 3 digits after the point.",
    ],
    learned: "3/8 is exactly 0.375. The other two were cut short: 1/3 is really 0.333333… and 2/11 is 0.181818…, with the 18 repeating. A fraction made of whole numbers always does one of these two things: it stops, or it repeats.",
  },
  606: {
    why: "3 × 4 is short for 4 + 4 + 4, so 2 + 3 × 4 means 2 + 4 + 4 + 4, which is 14. If everyone picked their own order, the same line would mean different things to different people. Brackets let you say \"do this part first\".",
    use: "Spreadsheets and programming languages follow this order. Some simple calculators do not. They just work through the buttons in the order you press them.",
    lines: [
      "Multiply first, then add.",
      "The brackets make the adding go first.",
      "The power goes first: 3 × 3. Then multiply by 2.",
    ],
    learned: "The first two lines use the same numbers, but the brackets changed 14 into 20. In the last line, 3 × 3 is 9, and 2 × 9 is 18. It is not 6 × 6, which would be 36.",
  },
  607: {
    why: "Think of an equation as a balanced scale. If you do the same thing to both sides, it stays balanced. Taking 4 from both sides leaves 3x = 15, and dividing both sides by 3 leaves x = 5.",
    use: "This works any time you know the result but not one of the parts. If a $4 delivery fee and 3 equal lunches cost $19, each lunch costs $5.",
    lines: [
      "Undo the + 4 first, then undo the × 3. The brackets make the subtracting go first.",
      "Show x.",
      "Put x back into 3x + 4. If it gives 19, your answer is right.",
    ],
    learned: "x is 5, and putting it back gives 19, so it is right. You can check any equation this way, without an answer key.",
  },
  608: {
    why: "Each extra mile adds the same $2, so every step along the graph climbs by the same amount. Equal steps make a straight line. A higher price per mile would make a steeper line, and a higher starting fee would lift the whole line up.",
    use: "Phone plans, plumbers and gyms often charge this way: a fixed amount, plus so much for each one you use.",
    lines: [
      "Give miles the values 0, 1, 2, 3, 4 and 5. range(6) stops before 6.",
      "Work out the fare and print it. Each fare becomes a dot on the graph.",
    ],
    learned: "The line starts at 3, not 0, because you pay $3 before the taxi moves. Then it climbs 2 for every mile, so the slope is 2.",
  },
  609: {
    why: "Every point on a line is one possible bill: visits across, dollars up. The point where two lines cross is on both of them, so there the visits match and the cost matches. Plan A starts $12 higher, but plan B climbs $4 more on every visit, so it catches up after 12 ÷ 4 = 3 visits.",
    use: "Businesses use the same picture to find the break-even point, where the money coming in matches the money going out.",
    lines: [
      "def starts a new rule. This one is called plan_a, and x is the number of visits.",
      "Plan A costs $12 to join, plus $2 for each visit.",
      "Start a second rule, called plan_b.",
      "Plan B costs $6 for each visit.",
      "Send both rules to the drawing code above. No spaces at the start of this line.",
    ],
    learned: "The lines cross at 3 visits, where both plans cost $18. For fewer visits the orange line, plan B, is lower, so it is cheaper. For more visits the blue line, plan A, is cheaper.",
  },
  610: {
    why: "Cut a circle into many thin slices and lay them side by side, pointing up, then down, then up. They almost make a rectangle. Its height is the radius, and its width is half the distance around the circle, which is π × radius. So the area is π × radius × radius.",
    use: "It tells you how much paint a round table needs, how much water fits in a pipe, and which pizza to order.",
    lines: [
      "Try a radius of 5, then a radius of 10.",
      "Work out π × radius × radius, round it to 1 decimal place, and print it.",
    ],
    learned: "The big pizza is only twice as wide, but it has 4 times as much pizza. It grew 2 times across and 2 times up, and 2 × 2 is 4. So two 10-inch pizzas are only half as much as one 20-inch pizza.",
  },
  611: {
    why: "Draw a square on each side of the triangle. The two smaller squares together have exactly the same area as the biggest one. So take the 5 × 5 square away from the 13 × 13 square, and what is left is the square on the pole. Its square root is the height.",
    use: "Builders use it to make square corners, and maps and games use it to find the straight-line distance between two points.",
    lines: [
      "Square the wire, take away the ground squared, then take the square root.",
      "Draw from the bottom of the pole to the wire's end, up the wire to the top, and back down the pole.",
      "Show the drawing.",
      "Print the height.",
    ],
    learned: "The pole is exactly 12 feet tall. Check it: 5² is 25 and 12² is 144. Together they make 169, which is 13².",
  },
  612: {
    why: "After a quarter turn to the left, \"across\" points up, so the old x becomes the new y. What used to be \"up\" now points left. Left is the negative direction, so the old y becomes −y. Every corner follows the same rule, so the shape keeps its size.",
    use: "Video games, animation and drawing apps turn pictures this way, by moving every corner with a rule.",
    lines: [
      "def starts a new rule. This one is called move, and a corner's x and y go into it.",
      "Hand back the new corner: −y across, x up.",
      "Send the rule to the drawing code above. No spaces at the start of this line.",
    ],
    learned: "The corner (4, 1) landed on (−1, 4). The orange triangle is the same size as the blue one, only turned around the white dot at (0, 0). Now change the rule to return -x, y for a mirror image, or return x + 3, y to slide it.",
  },
  613: {
    why: "The mean uses the size of every number, so one very long walk pulls it up. The median only cares about who is in the middle. If the 28 became 100, the median would still be 3.",
    use: "Reports about pay often give the median, because a few very high earners would pull the mean up and make a typical person look richer.",
    lines: [
      "Add all the times, divide by how many there are, and print the mean.",
      "Make a new list with the times in order, smallest first.",
      "Print the middle one. Python counts from 0, so [2] is the third of the five.",
    ],
    learned: "The mean is 8 minutes, but four of the five friends walk 4 minutes or less. The median, 3, describes them better. When someone says \"average\", ask which one they mean.",
  },
  614: {
    why: "Only 1 + 1 makes 2, so a total of 2 is rare. But 7 works with every number on the first die: 1 + 6, 2 + 5, 3 + 4, 4 + 3, 5 + 2 and 6 + 1. The more ways there are to make a total, the more often it turns up.",
    use: "Board game designers count this way to see which rolls players will get most often. Counting the ways something can happen is the starting point for working out its chance.",
    lines: [
      "Give total the values 5, 6, 7, 8 and 9. range(5, 10) stops before 10.",
      "Count the ways to make this total and print the number.",
    ],
    learned: "7 is at the top with 6 ways out of 36, which is 1 roll in every 6 on average. Now change the numbers to range(2, 13) and run it again to see the whole mountain.",
  },
  // ---------- Grades 9-12 ----------
  621: {
    why: "Pretend everyone was a child: 10 × $5 is $50. The real bill is $12 more. Swapping one child for an adult adds $3, so it takes 12 ÷ 3 = 4 swaps to reach $62. Subtracting the clues does exactly the same thing with letters.",
    use: "It works whenever two things are mixed and you only know the totals, such as coins in a jar, ingredients in a recipe or two kinds of ticket.",
    lines: [
      "The bill, minus what 10 children would pay. This is the part the adults added.",
      "Each adult adds $3 more than a child, so divide by 3.",
      "Show the number of adults.",
      "Everyone else is a child.",
    ],
    learned: "4 adults and 6 children. Check both clues: 4 + 6 is 10 tickets, and 4 × 8 + 6 × 5 is 32 + 30, which is $62.",
  },
  622: {
    why: "When you multiply (x + p)(x + q), the plain numbers multiply to give the last part, and the two x terms add up to give the middle. Factoring runs that backwards. There are only a few pairs to try, so a computer can check them all.",
    use: "Factoring solves equations. If two brackets multiply to 0, one of them must be 0. So x² + 7x + 12 = 0 means x is −3 or −4.",
    lines: [
      "Try each whole number from 1 to 6. range(1, 7) stops before 7.",
      "The other number is 7 − p. Check whether the two multiply to 12.",
      "If they do, print p. The extra spaces mean this only happens when the check is true.",
    ],
    learned: "3 and 4 add up to 7 and multiply to 12, so x² + 7x + 12 = (x + 3)(x + 4). Both were printed because 3 × 4 and 4 × 3 both pass the test.",
  },
  623: {
    why: "Each year's 10% is taken from a bigger amount than the year before. The first year adds $10, the second adds $11, and the third adds $12.10. The rate never changes, but the dollars do.",
    use: "Savings, loans and unpaid credit card bills all grow this way. Most savings accounts pay far less than 10%, but debt can grow this fast or faster.",
    lines: [
      "Repeat for years 1 to 5. range(1, 6) stops before 6.",
      "Grow the money by 10% and keep the new amount.",
      "Show this year's total, rounded to cents. Each total becomes a dot on the graph.",
    ],
    learned: "If you earned a flat $10 a year, you would have $150. You have $161.05. The extra $11.05 is interest earned on interest, and the gap gets wider every year.",
  },
  624: {
    why: "The plain curve is lowest when the number being squared is 0. In (x − 2)² that happens at x = 2, not at x = 0, so the whole curve slides to the right. Adding 1 afterwards makes every height 1 bigger, so the whole curve slides up.",
    use: "The same trick works on any curve. People who model tides, sound and sales start with a simple shape and slide it to match what they measured.",
    lines: [
      "def starts a new rule. This one is called f, and x is the number that goes into it.",
      "Take away 2, square it, then add 1. ** 2 means squared.",
      "Send the rule to the drawing code above. No spaces at the start of this line.",
    ],
    learned: "The lowest point moved from (0, 0) to (2, 1). The shape did not change at all, only its place. Now try (x + 1) ** 2 + 3 and guess where it will go before you run it.",
  },
  625: {
    why: "The $10 coupon takes off the same amount whenever you use it. The 20% coupon takes more from a bigger price. Used first, it takes 20% of $60. Used second, it only takes 20% of $50.",
    use: "Every app is built this way: small functions feeding their answers into each other. The order matters for coupons, taxes and photo filters.",
    lines: [
      "def starts a new function. This one is called percent_off, and price is the number that goes into it.",
      "20% off leaves 80%, so multiply by 0.8.",
      "Work from the inside out: $10 off first, then 20% off.",
      "Now the other way around: 20% off first, then $10 off.",
    ],
    learned: "Using the 20% coupon first saves you $2 more: 20% of $60 is $12, but 20% of $50 is only $10. In math, f(g(x)) and g(f(x)) are often different.",
  },
  626: {
    why: "Here is the proof for a triangle. Draw a line through the top corner, parallel to the bottom side. The two bottom angles have exact copies up there, one on each side of the top angle. Together the three angles make a straight line, which is 180°. Any other shape is just triangles joined together.",
    use: "Tile makers, carpenters and game designers use it to make corners fit together with no gaps.",
    lines: [
      "Try shapes with 3, 4, 5 and 6 sides.",
      "Two fewer triangles than sides, times 180 for each. Each total becomes a dot on the graph.",
    ],
    learned: "Each extra side adds one more triangle, so the total goes up by 180 every time. The dots make a straight line. You did not have to measure a single angle, and that is what a proof gives you.",
  },
  627: {
    why: "At n = 40, look at 40 × 40 + 40 + 41. The first two parts make 40 × 41, and one more 41 makes 41 × 41. So it had to fail there, however good it looked before. Knowing the reason is stronger than any number of examples.",
    use: "Mathematicians only accept a claim when there is a proof. Programmers have the same worry: passing 40 tests does not mean a program has no bugs.",
    lines: [
      "Keep repeating as long as the result is still prime.",
      "Move on to the next number.",
      "The loop has stopped, so n failed. Print it, and the number it made.",
    ],
    learned: "The pattern worked 40 times in a row, from 0 to 39, and then broke. 1681 is 41 × 41. The mathematician Leonhard Euler noticed this pattern in 1772.",
  },
  628: {
    why: "Two triangles with the same angles have the same shape, even when one is much bigger. It is like enlarging a photo: every length is multiplied by the same number. Find that number from the sides you know, then use it on the side you do not.",
    use: "Maps, blueprints and model cars all work this way. A camera does too, because a tall building makes a small, similar picture.",
    lines: [
      "Divide the tree's shadow by your shadow.",
      "Show how many times bigger it is.",
      "Your height, made that many times bigger, is the tree's height.",
    ],
    learned: "The tree is 7.5 times bigger than you in every direction, so it is 45 feet tall. This only works if both shadows are measured at the same time of day.",
  },
  629: {
    why: "You can test the one third with water: a cone fills a matching can in exactly 3 pours. Calculus proves it by adding up thin circles that shrink toward the tip. The same one third is true for a pyramid inside a box.",
    use: "It tells you how much an ice cream cone, a funnel or a pile of sand holds.",
    lines: [
      "Area of the circle, times the height.",
      "Show the can's volume, rounded to 1 decimal place.",
      "The cone holds one third as much.",
    ],
    learned: "The can holds 282.7 cubic centimeters and the cone holds 94.2, so it takes exactly 3 cones to fill the can. That is true for any width and height, as long as they match.",
  },
  630: {
    why: "Every right triangle with a 30° angle has the same shape, big or small. So its height divided by its distance is always the same number, about 0.577. That number is tan(30°). Multiply it by your distance and you get the height.",
    use: "Surveyors measure hills and buildings this way, and pilots and game programmers use the same three functions: sine, cosine and tangent.",
    lines: [
      "Turn the angle into radians, find its tangent, and multiply by the distance.",
      "Draw along the ground, up the building, and back down your line of sight.",
      "Show the drawing.",
      "Print the height, rounded to 1 decimal place.",
    ],
    learned: "The building is about 28.9 meters tall. If you measure the angle from eye level instead of the ground, add the height of your eyes.",
  },
  631: {
    why: "Cosine tracks a point going around a circle. It starts at 1, drops to 0 after a quarter turn, reaches −1 halfway, and comes back. Here it is multiplied by the radius and subtracted from the center height, because you start at the bottom instead of the top.",
    use: "Sound, light and the length of the day through the year are all described with sine and cosine waves.",
    lines: [
      "Go through the five angles, a quarter turn at a time.",
      "Find the height at this angle, round it, and print it. Each height becomes a dot on the graph.",
    ],
    learned: "You start 2 meters up, reach 22 at the top, and come back to 2. The middle is 12 and the swing is 10 each way. After 360° the whole pattern repeats.",
  },
  632: {
    why: "At 90° the cosine is 0, so the last part vanishes and you are left with the Pythagorean theorem. If the angle is narrower, the cosine is positive and the third side gets shorter. If it is wider, the cosine is negative and the third side gets longer.",
    use: "It finds distances you cannot walk, such as across a lake or between two ships, when you can measure two sides and the angle between them.",
    lines: [
      "Turn the angle into radians and find its cosine.",
      "Pythagoras first, then the correction, then the square root.",
      "Print the third side.",
    ],
    learned: "The ends are 7 km apart. With a square corner it would have been √89, about 9.43 km. The roads are closer together than that, so the distance is shorter.",
  },
  633: {
    why: "A score on its own means little. Ten points above the mean is a lot if most people are within 5 points, but not much if scores are spread out widely. Dividing by the standard deviation measures every score with the same ruler.",
    use: "Doctors use z-scores to follow how children grow, and scientists use them to decide whether a result is surprising.",
    lines: [
      "Test 1: distance from the mean, divided by the standard deviation.",
      "Test 2: the same calculation with its own mean and standard deviation.",
    ],
    learned: "The 80 was the better result, even though 85 is a bigger number. If the scores follow a bell curve, only about 2 people in 100 score more than 2 standard deviations above the mean.",
  },
  634: {
    why: "Measure how far each dot is above or below the line, square those distances, and add them up. Of all the straight lines you could draw, this one makes that total as small as possible. That is why it is called the least squares line.",
    use: "Scientists use it to find trends, businesses use it to forecast sales, and it is one of the simplest forms of machine learning.",
    lines: [
      "Divide to get the slope: points gained for each extra hour.",
      "Step back from the middle point to find the score at 0 hours.",
      "Show the slope.",
      "Show the starting score.",
      "Draw the dots and your line.",
    ],
    learned: "Each extra hour goes with about 7 more points, and the line predicts 43 + 7 × 6 = 85 for 6 hours. Be careful: a trend shows that two things move together, not that one causes the other.",
  },
  635: {
    why: "The surprise comes from counting people instead of pairs. In a group of 23 there are 253 different pairs, and every pair is another chance of a match. We treat all 365 days as equally likely and leave out February 29.",
    use: "Computer security depends on this. It tells engineers how long a code must be before two files are likely to get the same one by accident.",
    lines: [
      "Go through the 23 people, counting from 0.",
      "This person must miss every birthday already taken. For the first person nothing is taken yet.",
      "The chance of a match is whatever is left over from 1.",
    ],
    learned: "Just 23 people make it a little more likely than not: about 51 times in 100. Change 23 to 50 and run it again. It jumps to about 97 in 100.",
  },
  636: {
    why: "Going up the list adds 1 and coming down the other list takes 1 away, so every pair has the same total. Turning many different numbers into many equal ones is what makes the shortcut work. That is a proof, not only a pattern, because it is true for any last number.",
    use: "It counts handshakes and matches too. If 101 people each shake hands once with everyone else, that is 5050 handshakes.",
    lines: [
      "Go through every number from 1 to 100. range(1, 101) stops before 101.",
      "Add this number to the running total.",
      "Show the total, once the loop has finished.",
      "Now use the shortcut.",
    ],
    learned: "Both ways give 5050. The loop needed 100 additions and the shortcut needed one multiplication and one division. A well-known story says Carl Friedrich Gauss spotted this as a schoolboy.",
  },
  637: {
    why: "Any whole number can be made from 1, 2, 4, 8 and so on, using each one at most once. So you only need to say yes or no for each place, and 1 and 0 do that. A computer's circuits only have to tell on from off.",
    use: "Everything in a computer is stored this way: numbers, letters, pictures and sound.",
    lines: [
      "Go through the places from biggest to smallest.",
      "// divides and drops the remainder. % 2 gives 1 for an odd number and 0 for an even one.",
    ],
    learned: "13 is 1101 in binary: 8 + 4 + 0 + 1. Now change number to 10, and work out the digits yourself before you run it.",
  },
  // ---------- Living Equations ----------
  722: {
    why: "Every point on the curve answers one question: for this x, what is y? The computer asks that 121 times and joins the answers. When x is small, −4 × x is the stronger part and pulls the curve one way. When x is large, x × x × x takes over and pulls it the other way, so the curve bends twice.",
    use: "Engineers draw equations to see where something breaks even, runs out or reaches its highest point. Those answers are often easier to spot on a curve than in the equation.",
    lines: [
      "def starts a new rule. This one is called f, and x is the number that goes into it.",
      "Work out y and hand it back. ** means \"to the power of\", so x ** 3 is x × x × x.",
      "Send the rule f to the drawing code above. No spaces at the start of this line.",
    ],
    learned: "The curve crosses the middle line at −2, 0 and 2. Those are the places where y is 0. Now change the equation, for example to math.sin(3 * x), and run it again.",
  },
  723: {
    why: "With c = 1 the results are 1, 2, 5, 26 and keep growing. With c = −1 they are −1, 0, −1, 0 forever and never get away. Once a result is more than 2 away from the center, it can never come back, so the code stops following that point and colors it by how many steps it lasted. The points that never escape stay dark, and together they make the shape.",
    use: "Mathematicians study it in a field called complex dynamics. Repeating one simple rule is also how computers model animal populations: this year's number is used to work out next year's.",
    lines: [
      "def starts a new rule. This one is called rule, and two numbers go into it: z is the last result, and c is the point being tested.",
      "The whole Mandelbrot equation: multiply z by itself, then add c.",
      "Send the rule to the drawing code above, and the picture starts to grow. No spaces at the start of this line.",
    ],
    learned: "For c = 1 you got 1, 2, 5, so that point runs away. The dark shape is every point that stayed close for all 30 steps, which is a good picture of the Mandelbrot set. More steps would sharpen its edges. Now change the rule to z * z * z + c and run it again.",
  },
  // ---------- University mathematics ----------
  713: {
    why: "Think of each list as an arrow. When both arrows are big in the same positions, the products are big and the total is large. If they point in opposite directions the total is negative, and if they are at right angles it is exactly zero. So one number tells you how much two arrows agree.",
    use: "Search engines and AI turn words into lists of numbers and use the dot product to find similar meanings. Video games use it to work out how brightly light hits a surface.",
    lines: [
      "Repeat once for each position. len(a) is 3, so i becomes 0, 1 and 2. Python counts from 0.",
      "a[i] is the number at position i. Multiply the pair and add the result to the running total.",
      "This starts at the left edge, so it runs once, after the loop has finished.",
    ],
    learned: "The most these two lists could ever score is about 56.5, so 56 means they point in almost the same direction.",
  },
  714: {
    why: "Each new term is half of the gap that is left before 2. Adding half of what remains always gets you closer, but it always leaves something, so the total never reaches 2. That is what it means for an endless sum to have a limit.",
    use: "The same idea gives the total effect of a repeated medicine dose, the value of payments that go on forever, and a way to work out sin and cos by adding simple terms.",
    lines: [
      "Repeat five times, once for each term.",
      "Add the current term to the running total.",
      "Print inside the loop, so you see the total after every step.",
      "Make the next term half as big.",
    ],
    learned: "The gap to 2 went 1, 0.5, 0.25, 0.125, 0.0625. It halves every time, so you can get as close to 2 as you like.",
  },
  715: {
    why: "Squaring multiplies a number by itself, so a bigger x is multiplied by something bigger. Each step up is larger than the one before: 1, then 3, 5, 7 and 9. Because the climb keeps growing, the graph curves upward instead of making a straight line.",
    use: "Thrown balls, satellite dishes and car headlights all follow this shape. A car's braking distance also grows with the square of its speed.",
    lines: [
      "Give x the values 0, 1, 2, 3, 4 and 5. range(6) stops before 6.",
      "Work out x squared and print it. Each printed number becomes a dot on the graph.",
    ],
    learned: "When x doubled from 2 to 4, the result went from 4 to 16. Doubling the input makes a square four times bigger.",
  },
  716: {
    why: "Zoom in far enough on a smooth curve and it looks like a straight line. A tiny step keeps you inside that nearly straight part, so rise over run gives the steepness right where you are standing. The smaller the step, the less the curve can bend in between.",
    use: "Speed is the slope of distance. Phones, engines and self-driving cars measure slopes like this all the time to see how fast something is changing.",
    lines: [
      "Find how much the height changed over the tiny step, then divide by the size of the step.",
      "Print the slope, rounded to 3 decimals.",
    ],
    learned: "You got 6.001, and the exact slope is 6. The extra 0.001 is the size of your step h. A smaller h would get closer.",
  },
  717: {
    why: "Nobody has a simple formula for the area of a curved shape, but everyone knows the area of a rectangle. Cover the shape with thin rectangles and add them up. The gaps along the top are the only mistake, and they shrink as the rectangles get thinner.",
    use: "This turns speed into distance, power into energy used, and rainfall readings into total rain.",
    lines: [
      "Visit the left edge of each strip: x is 0, 1, 2 and 3.",
      "Add one rectangle: height x times x, width 1.",
      "Print the area collected so far.",
    ],
    learned: "The total of 14 is below the true area of about 21.3, because each rectangle fits under the rising curve. Thinner rectangles would close that gap.",
  },
  718: {
    why: "Simply adding up the distances from the mean always gives zero, because the highs cancel the lows. Squaring makes every distance positive so nothing cancels. It also makes far-away values count for more. We divide by n because these four numbers are all of our data. For a sample taken from a bigger group, statisticians divide by n − 1 instead.",
    use: "Factories use it to check that parts come out the same, investors use it to measure risk, and scientists use it to decide whether a result could be luck.",
    lines: [
      "Add the data and divide by how many values there are. This is the balance point.",
      "Look at each value in the list, one at a time.",
      "Find its distance from the mean, square it, and add it to the total.",
      "Print the mean, then the average of the squared distances.",
    ],
    learned: "The mean and the variance both came out as 5, by coincidence. The square root of the variance is about 2.2, which is a typical distance from the mean.",
  },
  719: {
    why: "You have 5 ways to pick the first item and 4 to pick the second, which makes 20. But picking A then B gives the same pair as B then A, so every pair was counted twice. Dividing by the number of orders removes the repeats.",
    use: "It gives the odds in card games and lotteries, the number of games in a league, and how many combinations a tester has to try.",
    lines: ["Divide 5! by 2! and 3!. The // sign divides and keeps a whole number."],
    learned: "There are 10 pairs. Choosing 3 items out of 5 also gives 10, because picking 3 to keep is the same as picking 2 to leave behind.",
  },
  720: {
    why: "A square can never be negative. So (x − 3)² is smallest when it is zero, and that happens only at x = 3. The + 2 lifts the whole curve, which makes 2 the lowest value it can reach.",
    use: "Finding the lowest point is how delivery companies plan cheap routes and how AI learns: it adjusts itself until its error is as small as possible.",
    lines: ["Try x = 1, 2, 3, 4 and 5. range(1, 6) stops before 6.", "Work out the function and print it."],
    learned: "The numbers fall to 2 and then rise again in a mirror image: 6, 3, 2, 3, 6. The bottom of that valley is the minimum.",
  },

  // ---------- University science ----------
  901: {
    why: "Gravity pulls down but not sideways. So the sideways speed never changes, while the upward speed drops by 9.8 m/s every second until the ball falls back. The upward speed decides how long the ball is in the air, and the sideways speed decides how far it goes in that time.",
    use: "Coaches, firefighters aiming hoses and engineers launching rockets all start with this model, then add air resistance.",
    lines: [
      "Use the distance formula. Multiplying the angle by 2 accounts for the trip up and the trip down.",
      "Use the height formula, which depends only on the upward part of the speed.",
    ],
    learned: "At 45° the distance is exactly four times the height. Without air, 45° is also the angle that throws a ball the farthest over flat ground.",
  },
  902: {
    why: "Lifting something stores energy in its height. As it falls, that energy is not lost, it turns into motion. A heavier object has more energy to give, but it also needs more energy to speed up. Those two effects cancel, which is why mass drops out.",
    use: "Roller coasters, hydroelectric dams and pole vaulters all trade height for speed, or speed for height.",
    lines: ["Check two moments: after falling 2.5 m, and after falling 5 m.", "Turn the height lost into speed with v = √(2gh)."],
    learned: "Half way down it already has about 71% of its final speed, not 50%. Speed depends on the square root of the distance fallen.",
  },
  903: {
    why: "Voltage pushes charge around the circuit and resistance holds it back. Side by side, both resistors feel the full 12 volts and each carries its own current. Opening a second path lets more charge through, just as opening a second checkout lets more people through a store.",
    use: "Every home is wired this way. It is also why plugging in too many devices at once can trip a breaker: each one adds its own current.",
    lines: [
      "Add up how easily each path lets current through, then flip the answer back into a resistance.",
      "Print the combined resistance.",
      "Ohm's law: current is voltage divided by resistance.",
    ],
    learned: "Together they act like 2 Ω, less than either one alone. The 6 Ω path carries 2 amps and the 3 Ω path carries 4, which adds up to your 6.",
  },
  904: {
    why: "Temperature measures how much energy the moving particles have. In a sealed container they cannot spread out, so hotter particles hit the walls harder and more often. Kelvin starts at absolute zero, where that motion is as low as it can go, so doubling kelvin really does double the energy.",
    use: "It explains why tires gain pressure on a hot road, why spray cans must stay away from fire, and how car engines push their pistons.",
    lines: ["Try both temperatures, given in kelvin.", "Rearrange PV = nRT to find the pressure."],
    learned: "Twice the kelvin temperature gave twice the pressure. That only works in kelvin: going from 10 °C to 20 °C does not double anything.",
  },
  905: {
    why: "Hydrogen ion concentrations run from about 1 down to 0.00000000000001. A logarithm counts the powers of ten, which turns that awkward range into a scale of roughly 0 to 14. The minus sign makes the numbers positive, so more acid means a lower pH.",
    use: "Your blood has to stay very close to pH 7.4. Farmers, swimming pool owners and food makers all test pH.",
    lines: ["Try both concentrations.", "Count the powers of ten with log10, then flip the sign."],
    learned: "The first solution has 40 times more hydrogen ions than the second, yet the pH differs by only 1.6. Small steps on this scale are big changes.",
  },
  906: {
    why: "Nobody can say when one particular atom will decay, but each has the same chance every year. In a huge crowd of atoms, that means the same fraction goes in every equal stretch of time. Half are gone after 5,730 years, then half of what is left, and so on.",
    use: "It dates bones, wood and cloth. Doctors use the same math to work out how long a medicine or a scan tracer stays in the body.",
    lines: [
      "Divide the years by the half-life to count the halvings, then multiply by one half that many times.",
      "Run it backwards: log2 finds how many halvings leave 80%, then turn that into years.",
    ],
    learned: "Two half-lives left a quarter, not zero. The first 20% took only 1,845 years to go, because decay is fastest when there is the most left.",
  },
  907: {
    why: "Each child gets one copy of the gene from each parent. If a share q of all copies are the recessive kind, the chance of getting two is q × q. You can be a carrier in two ways, with the copy coming from either parent, which is where the 2 in 2pq comes from.",
    use: "Doctors use it to estimate how many people carry an inherited condition, and biologists use it to spot when evolution is changing a population.",
    lines: [
      "The trait needs two copies, so q² is the share who show it. The square root gives q.",
      "Every copy is one kind or the other, so the two shares add up to 1.",
      "Print the share of the recessive gene.",
      "Print the share of the other gene.",
      "Print the carriers: one copy of each, which can happen in two ways.",
    ],
    learned: "Only 4% of people show the trait, but 32% carry it without knowing. For every person who shows it there are eight carriers.",
  },
  908: {
    why: "A planet farther out has a longer path to travel. It also moves more slowly, because the Sun's pull gets weaker with distance. Those two effects multiply together, so the year grows faster than the distance does.",
    use: "Engineers use it to place satellites. Astronomers use it to find how far planets are from other stars, just by timing them.",
    lines: ["Try the distance of Mars, then of Jupiter.", "T² = a³ is the same as raising the distance to the power 1.5."],
    learned: "Jupiter is about 5 times farther from the Sun than Earth, but its year is almost 12 times longer.",
  },

  // ---------- Precalculus ----------
  1001: {
    why: "A function is a set of steps done in order. To get back, you undo the last step first, like taking off your shoes before your socks. Each step needs an opposite: adding undoes subtracting, and dividing undoes multiplying.",
    use: "Inverses turn Celsius back into Fahrenheit, unlock encrypted messages, and work out what you need to put in to get the result you want.",
    lines: [
      "def starts a new function. This one is called inverse, and x is the number that goes into it.",
      "Undo the steps in reverse: subtract 3 first, then divide by 2.",
      "Run the function forwards.",
      "Feed that result into the inverse to go back.",
    ],
    learned: "You started with 5, got 13, and came back to 5. Returning to the start is the test of a true inverse.",
  },
  1002: {
    why: "A parabola is symmetrical, so its two roots sit the same distance on either side of the middle, −b / (2a). The square root part is that distance. That is why the formula has ±: go left for one root and right for the other.",
    use: "It finds when a ball lands, where a business breaks even, and how long a braking car takes to stop.",
    lines: [
      "Work out the square root part. It measures how far apart the roots are.",
      "Step left from the middle for the smaller root.",
      "Step right from the middle for the larger root.",
    ],
    learned: "Check them: 2 × 2 − 5 × 2 + 6 = 0, and 3 × 3 − 5 × 3 + 6 = 0. Both really do make the function zero.",
  },
  1003: {
    why: "Doubling adds more each time because there is more to double. An exponent counts how many doublings have happened. A logarithm turns that question around and asks how many doublings are needed, which is why the two undo each other.",
    use: "They describe savings with interest, the spread of disease, the loudness of sound and the strength of earthquakes.",
    lines: [
      "Double 100 five times. ** means to the power of.",
      "Find how many times bigger the target is, then ask how many doublings that takes.",
      "Print the hours, rounded to 3 decimals.",
    ],
    learned: "6400 is 64 times the start, and 2 × 2 × 2 × 2 × 2 × 2 = 64. That is six doublings, so six hours.",
  },
  1004: {
    why: "As a point goes around a circle, its height is set by the angle alone. It changes quickly when the point is moving straight up, at 0°, and barely at all near the top, at 90°. That uneven pace is what gives a sine wave its smooth, rounded shape.",
    use: "Sound, radio, household electricity and ocean tides are all described with sine waves.",
    lines: [
      "Go through the angles one at a time.",
      "Convert degrees to radians, then find the height on the circle.",
      "Round the height and print it.",
    ],
    learned: "Going from 0° to 30° already took you half way up. The last 60° added only the other half.",
  },
  1005: {
    why: "n / (n + 1) is always 1 minus a small piece: 1 / (n + 1). As n gets larger that piece shrinks toward zero, so the whole thing closes in on 1. It never arrives, because the piece is never exactly zero.",
    use: "Limits are how calculus deals with speed at a single instant, and how programmers tell which program stays fast when there is much more data.",
    lines: ["Try four values of n, each larger than the last.", "Work out the term and print it."],
    learned: "The distance to 1 went 0.5, 0.2, 0.1, 0.01. Name any tiny distance you like, and a large enough n will get closer than that.",
  },
  1006: {
    why: "The sideways and upward steps between two points make the two short sides of a right triangle, and the straight line between them is the long side. The Pythagorean theorem then gives its length. The midpoint is simply the average position.",
    use: "Maps, games and delivery apps use it to find what is closest. Phones use distances like these to work out where you are.",
    lines: [
      "Square the sideways and upward steps, add them, and take the square root.",
      "Print the distance.",
      "Average the x values, then average the y values.",
    ],
    learned: "The steps were 3 across and 4 up, which gives exactly 5. Builders use a 3-4-5 triangle to check that a corner is perfectly square.",
  },

  // ---------- Differential calculus ----------
  1007: {
    why: "x² − 4 is the same as (x − 2)(x + 2). Everywhere except x = 2 you can cancel the (x − 2), which leaves x + 2. The function has a single missing point, but the points around it still show clearly where it was heading.",
    use: "Speed at one instant is distance divided by time when both are zero. Limits are what make that question possible to answer.",
    lines: [
      "Come close to 2 from below and from above, without ever using 2 itself.",
      "Work out the fraction at that x.",
      "Round it and print it.",
    ],
    learned: "3.9 and 3.99 came up from below, 4.01 and 4.1 came down from above. Both sides point to 4, so the limit is 4.",
  },
  1008: {
    why: "Two points on a curve always give a line, and its slope is an average over the gap between them. As the gap closes, that average is taken over less and less, until it describes a single point. What it settles on is the derivative.",
    use: "Any question that asks how fast something is changing right now is a derivative: speed, growth, cooling or profit.",
    lines: [
      "Try three gaps, each ten times smaller than the last.",
      "Rise over run between the two points.",
      "Round it and print it.",
    ],
    learned: "The slopes 7, 6.1 and 6.01 are each exactly 6 + h. Let h shrink to nothing and only 6 is left, which is 2x at x = 3.",
  },
  1009: {
    why: "Picture x² as a square. Make each side a tiny bit longer and it grows along two edges, each x long, so its rate of growth is 2x. A cube grows across three faces, each x², which gives 3x². The power tells you how many sides are growing.",
    use: "It is the rule used most in calculus. Engineers use it for motion and strength, and economists use it for cost and profit.",
    lines: [
      "Use the rule: x³ becomes 3x², and 4x becomes 4.",
      "Check it by stepping a tiny bit to each side and measuring the slope.",
      "Print the check, rounded to 3 decimals.",
    ],
    learned: "Both ways gave 8. The rule took one line and no tiny steps, which is why it is worth learning.",
  },
  1010: {
    why: "Imagine two gears. If the first turns the second twice as fast, and the second turns a third three times as fast, the third turns six times as fast. Rates that pass through each other multiply, and nested functions work the same way.",
    use: "An AI model is thousands of functions inside each other. Training it means using the chain rule to find how each part affected the mistake.",
    lines: [
      "Work out the inside first, 2x + 1.",
      "The outside gives 3 × inside², and the inside changes at a rate of 2.",
      "Check it with a tiny step to each side.",
      "Print the check, rounded to 3 decimals.",
    ],
    learned: "Both ways gave 54. If you forget the inside's rate of 2, you get 27, which is the most common mistake with this rule.",
  },
  1011: {
    why: "While the area is still growing, its slope is positive, and once it is shrinking, the slope is negative. To go from one to the other it has to pass through zero. So the best point is where the slope is zero: the top of the hill is flat.",
    use: "Companies use it to set prices, engineers use it to save material, and navigation apps use the same idea to find the quickest route.",
    lines: [
      "Try every width from 1 to 19.",
      "The two sides add up to 20, so the length is 20 − x. Multiply to get the area.",
      "Is this the largest area so far?",
      "If it is, remember the area.",
      "Remember the width that gave it, too.",
      "Print the winner once every width has been tried.",
    ],
    learned: "The best rectangle is 10 by 10, a square. For a fixed amount of fence, a square always holds more than any other rectangle.",
  },
  1012: {
    why: "Velocity is how much the position changes each second, which is the slope of the height graph. Gravity takes away the same amount of velocity every second, so the velocity falls in a straight line even though the ball's height follows a curve.",
    use: "Speedometers, airbag sensors and the step counter in your phone all depend on rates of change like this.",
    lines: ["Check each second from 0 to 4.", "Work out the velocity at that moment and print it."],
    learned: "Velocity reached 0 at 2 seconds. That is the top, where the ball stops for an instant. It then comes down as fast as it went up, 20 m/s.",
  },

  // ---------- Integral calculus ----------
  1013: {
    why: "Sliding a curve up or down does not change how steep it is anywhere. So a slope alone cannot tell you the height, and many curves share the same slope. One known point fixes the height and leaves only one curve.",
    use: "It turns acceleration into speed and speed into position. That is how a submarine or spacecraft can track where it is without GPS.",
    lines: ["Try x = 1, 2 and 3.", "Square x, then add the starting height C."],
    learned: "The jumps between your answers, starting from 5, were 1, 3 and 5. They keep growing because the slope 2x keeps growing.",
  },
  1014: {
    why: "Under a rising curve, a rectangle that uses the middle height is a little too tall on the left of its strip and a little too short on the right. Those two mistakes nearly cancel, so even a few rectangles come close.",
    use: "Computers use sums like this whenever there is no exact formula: for the lift on a wing, the dose in a scan, or energy use over a day.",
    lines: [
      "Go through the 4 strips.",
      "Find the x in the middle of this strip.",
      "Add height times width to the area.",
      "Print the estimate.",
      "Print the exact answer from calculus to compare.",
    ],
    learned: "Four rectangles gave 21, within 2% of the exact 21.333. With 100 strips you could hardly tell them apart.",
  },
  1015: {
    why: "Let the area grow as you slide to the right. At each moment you are adding a thin strip as tall as the curve, so the area grows at a rate equal to the curve's height. That means the area is a function whose slope is the curve, which is exactly what an antiderivative is.",
    use: "This is the bridge between the two halves of calculus. It lets engineers find a total in one step instead of adding millions of pieces.",
    lines: [
      "Use the theorem: the value at the end minus the value at the start.",
      "Now the slow way: go through 200 thin rectangles.",
      "Find the middle of this rectangle, starting from x = 1.",
      "Add its height, 2x, times its width.",
      "Print the total to compare.",
    ],
    learned: "One subtraction gave the same 8 as adding 200 rectangles. That shortcut is why this theorem is called fundamental.",
  },
  1016: {
    why: "Spot a function and its own derivative in the same problem, and the chain rule has been here before you. The 2x is there because x² + 1 changes at a rate of 2x. Calling the inside u absorbs that part and leaves a simple power.",
    use: "It is the first method to try on a hard integral. Physics and probability problems are solved with it every day.",
    lines: [
      "u goes from 1 to 2, and the antiderivative of u² is u³ / 3.",
      "Check it with 1000 thin rectangles.",
      "Find the middle of this rectangle.",
      "Add the original function's height times the width.",
      "Print the check, rounded to 3 decimals.",
    ],
    learned: "Both ways gave 2.333, which is 7/3. Notice that the limits changed as well: x went from 0 to 1, but u went from 1 to 2.",
  },
  1017: {
    why: "At each x, the gap between the curves is top minus bottom, and that gap is the height of a thin strip. Adding up the strips gives the space between. Anything below both curves cancels out in the subtraction.",
    use: "It measures how unequal incomes are, how much two signals differ, and how much material is left after cutting out a curved shape.",
    lines: [
      "Go through 1000 thin strips.",
      "Find the x in the middle of this strip.",
      "Top minus bottom gives the height. Multiply by the width and add it.",
      "Print the area, rounded to 4 decimals.",
    ],
    learned: "0.1667 is 1/6. The curves meet at x = 0 and x = 1, and those crossing points are what set the edges of the area.",
  },
  1018: {
    why: "A rate tells you which way to go right now. Follow it for a short time, look again, and follow the new rate. This is how you would walk through fog, using only what you can see near your feet. Smaller steps mean you check your direction more often.",
    use: "Weather forecasts, disease models and spacecraft paths are all worked out by taking millions of small steps like these.",
    lines: [
      "Take three steps, one for each year.",
      "Add this year's growth: the rate times the length of the step.",
      "Print the new size.",
    ],
    learned: "Your 337.5 is below the exact 448, because each step ignored the growth that happened during the year. Shorter steps would fix that.",
  },

  // ---------- Multivariable calculus ----------
  1019: {
    why: "Two arrows lie flat on one tilted surface, and only one line sticks straight out of it. The cross product finds that line. Its length is the area of the slanted box the two arrows make, so arrows that point the same way give zero.",
    use: "It tells a mechanic how hard a wrench turns a bolt, and tells a game which way a wall is facing so it can be lit correctly.",
    lines: [
      "Square each part, add them, and take the square root to get the length.",
      "The first part uses only the second and third numbers.",
      "The second part uses only the third and first numbers.",
      "The third part uses only the first and second numbers.",
    ],
    learned: "Test it with a dot product: 1 × (−6) + 2 × 6 + 2 × (−3) = 0. Zero means the new arrow really is at right angles to a.",
  },
  1020: {
    why: "Picture standing on a hill. How steep it is depends on which way you walk. Partial derivatives measure the steepness going exactly east and exactly north. Together, those two numbers are enough to work out the slope in any direction.",
    use: "They answer questions like how much sales would change if only the price changed. AI training calculates millions of them at once.",
    lines: [
      "Nudge only x, and leave y alone. Rise over run gives the x-slope.",
      "Nudge only y, and leave x alone. That gives the y-slope.",
    ],
    learned: "The x-slope is 20 and the y-slope is 7. Here a small change in x matters almost three times as much as the same change in y.",
  },
  1021: {
    why: "Under a curve you add thin rectangles. Under a surface you add thin columns, each standing on a small square of floor. You need two directions to cover a floor, so you need two loops, one inside the other.",
    use: "It gives the water in a lake from depth readings, the total rain over a region, and the mass of an object that is thicker in some places.",
    lines: [
      "Go across the floor in the x direction.",
      "For each x, go all the way along the y direction.",
      "Find the middle of this square in x.",
      "Find the middle of this square in y.",
      "Add one column: its height, x times y, times the area of its base.",
      "Print the total volume.",
    ],
    learned: "400 small columns added up to 9, the same as 2 × 4.5 from the exact method.",
  },
  1022: {
    why: "Imagine a tiny box in flowing water. If more flows out than in, the flow is spreading, and divergence is positive. Now imagine a tiny paddle wheel. If the water is faster on one side it turns, and curl measures how much.",
    use: "Weather maps use both to find rising air and spinning storms. The laws of electricity and magnetism are written with them.",
    lines: [
      "How P changes as you move in x.",
      "How P changes as you move in y.",
      "How Q changes as you move in x.",
      "How Q changes as you move in y.",
      "Divergence adds the two changes that point outward.",
      "Curl subtracts the two changes that make it turn.",
    ],
    learned: "Divergence 9 is positive, so the flow is spreading out here. Curl −2 is negative, so a paddle wheel would turn clockwise.",
  },
  1023: {
    why: "Work is force times distance in the direction you move. On a curved route the direction keeps changing, so you add up many tiny straight steps. For a force that comes from the slope of a height, any route between two points climbs the same total height.",
    use: "It is why climbing a mountain takes the same energy against gravity by the steep path or the winding one.",
    lines: [
      "Split the trip into 1000 tiny steps.",
      "t runs from 0 at the start to 1 at the end.",
      "On the straight line x = 2t and y = 3t. Add force times step.",
      "On the curve x = 2t and y = 3t². Add force times step again.",
      "Print the work along the straight line.",
      "Print the work along the curve.",
    ],
    learned: "Two different routes took the same work, 6. That is what makes a force conservative.",
  },
  1024: {
    why: "Fill the shape with tiny whirlpools that all turn the same way. Where two of them touch, they move in opposite directions and cancel. Only the outer edges have no neighbor to cancel them, so all the spin inside shows up on the boundary.",
    use: "Surveyors and map software find the area of land from its corners this way. A tool called a planimeter does it by tracing the outline.",
    lines: [
      "The inside: a curl of 2 times an area of 2 × 2.",
      "Visit each of the four corners.",
      "Find the next corner. The % sign wraps the last corner back to the first.",
      "Add this side's share, using the two corners at its ends.",
      "Print the total from walking around the edge.",
    ],
    learned: "Both gave 8. Divide by 2 and you get 4, the area of the square, found using nothing but its corners.",
  },

  // ---------- Applied calculus ----------
  1025: {
    why: "Distance is speed times time, but the speed kept changing. Between two readings a few moments apart, it probably changed smoothly, so the average of the two is a fair guess. More readings make the guess better.",
    use: "Fitness watches, electricity meters and flight recorders all turn a list of readings into a total like this.",
    lines: [
      "Go through each pair of neighbors. Four readings make three pairs.",
      "Add the average of the two readings. Each gap lasts one second.",
      "Print the total distance.",
    ],
    learned: "The three seconds covered 5, 12 and 13 meters, which adds up to 30.",
  },
  1026: {
    why: "Heat moves faster when the difference in temperature is bigger. Hot coffee in a cool room loses heat quickly, but as it nears room temperature there is less difference to drive it. So the cooling slows down and never quite finishes.",
    use: "Cooks use it to cool food safely and engineers use it to stop computers overheating. Investigators can use it for a rough time of death, though it is not precise.",
    lines: [
      "Shrink the starting difference by e to the power −kt, then add the room temperature back.",
      "Run it backwards with a logarithm to find the time.",
    ],
    learned: "It lost about 44 degrees in the first 10 minutes, or 4.4 a minute. The next 5.75 degrees took 2.5 minutes, only 2.3 a minute.",
  },
  1027: {
    why: "A tall, thin can uses a lot of metal on its side. A short, wide one uses a lot on its top and bottom. Somewhere between them, making it wider starts to cost as much as it saves. That turning point is where the derivative is zero.",
    use: "Package designers use it to save material. The same method shapes pipes, tanks and boxes.",
    lines: [
      "Solve r³ = 1000 / (2π). The power 1/3 is a cube root.",
      "Work out the height that makes the volume 1000.",
      "Print the radius.",
      "Print the height.",
    ],
    learned: "The height is exactly twice the radius, so the best can is as tall as it is wide. Real cans are often taller, because they are easier to hold and stack.",
  },
  1028: {
    why: "The force starts at zero and grows as you squeeze, so you cannot just multiply force by distance. Add up many tiny pushes instead. The force graph is a triangle, and the area of a triangle is half its base times its height, which is where the ½ comes from.",
    use: "Car suspensions, trampolines, wind-up toys and archery bows all store energy this way.",
    lines: [
      "Split the squeeze into 100 tiny distances.",
      "Go through each small piece.",
      "Add force times distance. The force is k times how far it is already squeezed.",
      "Print the stored energy.",
      "Turn that energy into speed with v = √(2 × energy / mass).",
    ],
    learned: "The spring stored 1 joule and launched the ball at 10 m/s. Squeezing it twice as far would store four times the energy.",
  },
  1029: {
    why: "The chance of waiting exactly 5 minutes, to the last split second, is zero, so we ask about a range instead. The chance of landing in a range is the area under the curve there. All the possibilities together have an area of 1, which is why you can subtract from 1.",
    use: "Call centers use it to decide how many people to hire, and engineers use it to predict when parts will fail.",
    lines: [
      "The area from 0 to 5: the chance of waiting less than 5 minutes.",
      "The area from 10 onward: the chance of waiting more than 10.",
    ],
    learned: "Most people, 63%, wait less than the average. A few very long waits pull the average up, and about 1 person in 7 waits more than twice as long.",
  },
  1030: {
    why: "A small group has plenty of room, so it grows in proportion to its size. As it fills the space, the part in brackets shrinks and slows it down. Growth is fastest at half the limit, where there are many to multiply and still plenty of room.",
    use: "It describes yeast in bread, fish in a lake, the spread of a rumor, and how a new product sells.",
    lines: [
      "Take three steps, one for each year.",
      "Add this year's growth, reduced by how full the space already is.",
      "Print the new population, rounded to 2 decimals.",
    ],
    learned: "Without the limit you would have reached 33.75 instead of 28.91. The brake is already working, and it gets stronger as P nears 100.",
  },
};

// Published sources each lesson was checked against on 2026-12-25, shown to learners.
const sources = {
  621: [
    ["OpenStax, Rice University", "https://openstax.org/books/elementary-algebra-2e/pages/5-4-solve-applications-with-systems-of-equations"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/System_of_linear_equations"],
  ],
  622: [
    ["OpenStax, Rice University", "https://openstax.org/books/elementary-algebra-2e/pages/7-2-factor-trinomials-of-the-form-x2-bx-c"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Factorization"],
  ],
  623: [
    ["OpenStax, Rice University", "https://openstax.org/books/college-algebra-2e/pages/6-1-exponential-functions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Compound_interest"],
  ],
  624: [
    ["OpenStax, Rice University", "https://openstax.org/books/college-algebra-2e/pages/3-5-transformation-of-functions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Quadratic_function"],
  ],
  625: [
    ["OpenStax, Rice University", "https://openstax.org/books/college-algebra-2e/pages/3-4-composition-of-functions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Function_composition"],
  ],
  626: [
    ["OpenStax, Rice University", "https://openstax.org/books/contemporary-mathematics/pages/10-4-polygons-perimeter-and-circumference"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Polygon"],
  ],
  627: [
    ["Wikipedia", "https://en.wikipedia.org/wiki/Formula_for_primes"],
    ["Wolfram MathWorld", "https://mathworld.wolfram.com/Prime-GeneratingPolynomial.html"],
  ],
  628: [
    ["OpenStax, Rice University", "https://openstax.org/books/elementary-algebra-2e/pages/8-7-solve-proportion-and-similar-figure-applications"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Similarity_(geometry)"],
  ],
  629: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/9-6-solve-geometry-applications-volume-and-surface-area"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Cone"],
  ],
  630: [
    ["OpenStax, Rice University", "https://openstax.org/books/algebra-and-trigonometry-2e/pages/7-2-right-triangle-trigonometry"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Trigonometric_functions"],
  ],
  631: [
    ["OpenStax, Rice University", "https://openstax.org/books/algebra-and-trigonometry-2e/pages/8-1-graphs-of-the-sine-and-cosine-functions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Sine_and_cosine"],
  ],
  632: [
    ["OpenStax, Rice University", "https://openstax.org/books/algebra-and-trigonometry-2e/pages/10-2-non-right-triangles-law-of-cosines"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Law_of_cosines"],
  ],
  633: [
    ["OpenStax, Rice University", "https://openstax.org/books/introductory-statistics-2e/pages/6-1-the-standard-normal-distribution"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Standard_score"],
  ],
  634: [
    ["OpenStax, Rice University", "https://openstax.org/books/introductory-statistics-2e/pages/12-3-the-regression-equation"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Simple_linear_regression"],
    ["Wikipedia: correlation is not cause", "https://en.wikipedia.org/wiki/Correlation_does_not_imply_causation"],
  ],
  635: [
    ["Wikipedia", "https://en.wikipedia.org/wiki/Birthday_problem"],
    ["Wolfram MathWorld", "https://mathworld.wolfram.com/BirthdayProblem.html"],
  ],
  636: [
    ["OpenStax, Rice University", "https://openstax.org/books/college-algebra-2e/pages/9-4-series-and-their-notations"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Triangular_number"],
  ],
  637: [
    ["OpenStax, Rice University", "https://openstax.org/books/contemporary-mathematics/pages/4-3-converting-with-base-systems"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Binary_number"],
  ],
  601: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/5-6-ratios-and-rate"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Unit_price"],
  ],
  602: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/6-5-solve-proportions-and-their-applications"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Ratio"],
  ],
  603: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/6-3-solve-sales-tax-commission-and-discount-applications"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Percentage"],
  ],
  604: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/3-2-add-integers"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Negative_number"],
  ],
  605: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/5-3-decimals-and-fractions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Repeating_decimal"],
  ],
  606: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/2-1-use-the-language-of-algebra"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Order_of_operations"],
  ],
  607: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/8-3-solve-equations-with-variables-and-constants-on-both-sides"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Equation_solving"],
  ],
  608: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/11-4-understand-slope-of-a-line"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Slope"],
  ],
  609: [
    ["OpenStax, Rice University", "https://openstax.org/books/elementary-algebra-2e/pages/5-1-solve-systems-of-equations-by-graphing"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/System_of_linear_equations"],
  ],
  610: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/9-5-solve-geometry-applications-circles-and-irregular-figures"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Area_of_a_circle"],
  ],
  611: [
    ["OpenStax, Rice University", "https://openstax.org/books/prealgebra-2e/pages/9-3-use-properties-of-angles-triangles-and-the-pythagorean-theorem"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Pythagorean_theorem"],
  ],
  612: [
    ["OpenStax, Rice University", "https://openstax.org/books/contemporary-mathematics/pages/10-5-tessellations"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Rotation_matrix"],
  ],
  613: [
    ["OpenStax, Rice University", "https://openstax.org/books/introductory-statistics-2e/pages/2-5-measures-of-the-center-of-the-data"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Median"],
  ],
  614: [
    ["OpenStax, Rice University", "https://openstax.org/books/contemporary-mathematics/pages/7-5-basic-concepts-of-probability"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Probability"],
  ],
  722: [
    ["OpenStax, Rice University", "https://openstax.org/books/college-algebra-2e/pages/5-3-graphs-of-polynomial-functions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Cubic_function"],
  ],
  723: [
    ["Wolfram MathWorld", "https://mathworld.wolfram.com/MandelbrotSet.html"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Mandelbrot_set"],
    ["Wikipedia: a rule for animal populations", "https://en.wikipedia.org/wiki/Logistic_map"],
  ],
  713: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-3/pages/2-3-the-dot-product"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Dot_product"],
  ],
  714: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-2/pages/5-2-infinite-series"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/1/2_%2B_1/4_%2B_1/8_%2B_1/16_%2B_%E2%8B%AF"],
  ],
  715: [
    ["OpenStax, Rice University", "https://openstax.org/books/college-algebra-2e/pages/5-1-quadratic-functions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Braking_distance"],
  ],
  716: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/3-1-defining-the-derivative"],
    ["Lamar University", "https://tutorial.math.lamar.edu/Classes/CalcI/DefnOfDerivative.aspx"],
  ],
  717: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/5-1-approximating-areas"],
    ["Lamar University", "https://tutorial.math.lamar.edu/Classes/CalcI/AreaProblem.aspx"],
  ],
  718: [
    ["OpenStax, Rice University", "https://openstax.org/books/introductory-statistics-2e/pages/2-7-measures-of-the-spread-of-the-data"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Variance"],
  ],
  719: [
    ["OpenStax, Rice University", "https://openstax.org/books/college-algebra-2e/pages/9-5-counting-principles"],
    ["Wolfram MathWorld", "https://mathworld.wolfram.com/Combination.html"],
  ],
  720: [
    ["OpenStax, Rice University", "https://openstax.org/books/college-algebra-2e/pages/5-1-quadratic-functions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Gradient_descent"],
  ],
  901: [
    ["OpenStax, Rice University", "https://openstax.org/books/university-physics-volume-1/pages/4-3-projectile-motion"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Projectile_motion"],
  ],
  902: [
    ["OpenStax, Rice University", "https://openstax.org/books/university-physics-volume-1/pages/8-3-conservation-of-energy"],
    ["NASA", "https://science.nasa.gov/resource/the-apollo-15-hammer-feather-drop/"],
  ],
  903: [
    ["OpenStax, Rice University", "https://openstax.org/books/university-physics-volume-2/pages/10-2-resistors-in-series-and-parallel"],
    ["HyperPhysics, Georgia State University", "http://hyperphysics.phy-astr.gsu.edu/hbase/electric/resis.html"],
  ],
  904: [
    ["OpenStax, Rice University", "https://openstax.org/books/chemistry-2e/pages/9-2-relating-pressure-volume-amount-and-temperature-the-ideal-gas-law"],
    ["HyperPhysics, Georgia State University", "http://hyperphysics.phy-astr.gsu.edu/hbase/Kinetic/idegas.html"],
  ],
  905: [
    ["OpenStax, Rice University", "https://openstax.org/books/chemistry-2e/pages/14-2-ph-and-poh"],
    ["OpenStax, Rice University", "https://openstax.org/books/chemistry-2e/pages/14-6-buffers"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/PH"],
  ],
  906: [
    ["OpenStax, Rice University", "https://openstax.org/books/chemistry-2e/pages/21-3-radioactive-decay"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Radiocarbon_dating"],
  ],
  907: [
    ["OpenStax, Rice University", "https://openstax.org/books/biology-2e/pages/19-1-population-evolution"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Hardy%E2%80%93Weinberg_principle"],
  ],
  908: [
    ["OpenStax, Rice University", "https://openstax.org/books/university-physics-volume-1/pages/13-5-keplers-laws-of-planetary-motion"],
    ["NASA", "https://science.nasa.gov/solar-system/orbits-and-keplers-laws/"],
  ],
  1001: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/1-4-inverse-functions"],
    ["Lamar University", "https://tutorial.math.lamar.edu/Classes/CalcI/InverseFunctions.aspx"],
  ],
  1002: [
    ["OpenStax, Rice University", "https://openstax.org/books/college-algebra-2e/pages/2-5-quadratic-equations"],
    ["Wolfram MathWorld", "https://mathworld.wolfram.com/QuadraticEquation.html"],
  ],
  1003: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/1-5-exponential-and-logarithmic-functions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Doubling_time"],
  ],
  1004: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/1-3-trigonometric-functions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Sine_and_cosine"],
  ],
  1005: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-2/pages/5-1-sequences"],
    ["Lamar University", "https://tutorial.math.lamar.edu/Classes/CalcII/Sequences.aspx"],
  ],
  1006: [
    ["OpenStax, Rice University", "https://openstax.org/books/college-algebra-2e/pages/2-1-the-rectangular-coordinate-systems-and-graphs"],
    ["Wolfram MathWorld", "https://mathworld.wolfram.com/Midpoint.html"],
  ],
  1007: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/2-2-the-limit-of-a-function"],
    ["Lamar University", "https://tutorial.math.lamar.edu/Classes/CalcI/TheLimit.aspx"],
  ],
  1008: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/3-1-defining-the-derivative"],
    ["Wolfram MathWorld", "https://mathworld.wolfram.com/Derivative.html"],
  ],
  1009: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/3-3-differentiation-rules"],
    ["Wolfram MathWorld", "https://mathworld.wolfram.com/PowerRule.html"],
  ],
  1010: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/3-6-the-chain-rule"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Backpropagation"],
  ],
  1011: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/4-7-applied-optimization-problems"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Square"],
  ],
  1012: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/3-4-derivatives-as-rates-of-change"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Velocity"],
  ],
  1013: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/4-10-antiderivatives"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Inertial_navigation_system"],
  ],
  1014: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-2/pages/3-6-numerical-integration"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Riemann_sum"],
  ],
  1015: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/5-3-the-fundamental-theorem-of-calculus"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Fundamental_theorem_of_calculus"],
  ],
  1016: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/5-5-substitution"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Integration_by_substitution"],
  ],
  1017: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-1/pages/6-1-areas-between-curves"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Gini_coefficient"],
  ],
  1018: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-2/pages/4-2-direction-fields-and-numerical-methods"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Euler_method"],
  ],
  1019: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-3/pages/2-4-the-cross-product"],
    ["Wolfram MathWorld", "https://mathworld.wolfram.com/CrossProduct.html"],
  ],
  1020: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-3/pages/4-3-partial-derivatives"],
    ["Wolfram MathWorld", "https://mathworld.wolfram.com/PartialDerivative.html"],
  ],
  1021: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-3/pages/5-1-double-integrals-over-rectangular-regions"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Multiple_integral"],
  ],
  1022: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-3/pages/6-5-divergence-and-curl"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Curl_(mathematics)"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Divergence"],
  ],
  1023: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-3/pages/6-3-conservative-vector-fields"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Conservative_force"],
  ],
  1024: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-3/pages/6-4-greens-theorem"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Shoelace_formula"],
  ],
  1025: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-2/pages/3-6-numerical-integration"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Trapezoidal_rule"],
  ],
  1026: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-2/pages/4-3-separable-equations"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Newton%27s_law_of_cooling"],
  ],
  1027: [
    ["Lamar University", "https://tutorial.math.lamar.edu/Classes/CalcI/Optimization.aspx"],
    ["MIT OpenCourseWare", "https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/9b8a2a35294350b387e24b0d8adfd632_MIT18_01SCF10_ex30sol.pdf"],
  ],
  1028: [
    ["OpenStax, Rice University", "https://openstax.org/books/university-physics-volume-1/pages/7-1-work"],
    ["HyperPhysics, Georgia State University", "http://hyperphysics.phy-astr.gsu.edu/hbase/pespr.html"],
  ],
  1029: [
    ["OpenStax, Rice University", "https://openstax.org/books/introductory-statistics-2e/pages/5-3-the-exponential-distribution"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Exponential_distribution"],
  ],
  1030: [
    ["OpenStax, Rice University", "https://openstax.org/books/calculus-volume-2/pages/4-4-the-logistic-equation"],
    ["Wikipedia", "https://en.wikipedia.org/wiki/Logistic_function"],
  ],
};

// Science for grades 6-12 keeps its text beside the lessons.
for (const lesson of require("./science-6-12.cjs")) {
  const { why, use, lines, learned } = lesson;
  concepts[lesson.id] = { why, use, lines, learned };
  examples[lesson.id] = lesson.example;
  sources[lesson.id] = lesson.sources;
}

const data = JSON.parse(fs.readFileSync(BE, "utf8"));
const lessons = data.lessons.filter((lesson) => lesson.kind === "math");
for (const lesson of lessons) {
  const concept = concepts[lesson.id];
  if (!concept) throw new Error(`Lesson ${lesson.id} "${lesson.title}" has no teaching text`);
  if (concept.lines.length !== lesson.hints.length)
    throw new Error(`Lesson ${lesson.id} has ${lesson.hints.length} lines to type but ${concept.lines.length} explanations`);
  if (!(sources[lesson.id]?.length >= 2)) throw new Error(`Lesson ${lesson.id} needs two sources`);
  const [ask, ...steps] = examples[lesson.id] ?? [];
  if (steps.length < 2) throw new Error(`Lesson ${lesson.id} needs a worked example`);
  lesson.math.concept = { ...concept, example: { ask, steps }, sources: sources[lesson.id].map(([name, url]) => ({ name, url })) };
}
const serialized = JSON.stringify(data, null, 2) + "\n";
fs.writeFileSync(FE, serialized);
fs.writeFileSync(BE, serialized);
console.log(`Added teaching text to ${lessons.length} math, calculus and science lessons.`);
