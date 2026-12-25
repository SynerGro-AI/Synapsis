// Idempotently add output evidence checks to the older terminal lessons, and
// repair two of them. Run after any add-devsetup-*.cjs or add-pi-*.cjs script,
// since those rewrite their lessons without these checks.
const fs = require("fs");
const path = require("path");

const FE = path.join(__dirname, "..", "public", "data", "lessons.json");
const BE = path.join(__dirname, "..", "..", "backend", "Synapsys.Api", "Data", "lessons.json");
const data = JSON.parse(fs.readFileSync(BE, "utf8"));
const find = (id) => data.lessons.find((lesson) => lesson.id === id);

// 103 had nothing in its folder, so its commit could never succeed.
find(103).terminal.seed = {
  "hello.txt": { type: "file", content: "Hello from my first repository" },
};

// 119 showed a wrong total but never asked the learner to correct it.
find(119).description =
  "A quick debugging technique is to print a value and compare it with what you expect. Here the total should be 15, but the program prints something else. Run it, use the printed values to find the faulty line, fix it, and run it again to prove the fix. This sandbox runs a small part of JavaScript: variable declarations, arithmetic, and console.log.";
find(119).terminal.intro = "The price is 3 and the quantity is 5. Find out why the total is wrong, then fix it.";
find(119).terminal.steps = [
  { cmd: "cat total.js", why: "Read the inputs, the calculation, and the print statements." },
  { cmd: "node --check total.js", why: "The syntax is fine, so this is a logic mistake. No tool will point to it for you." },
  { cmd: "node total.js", why: "Compare the two printed values. They should match, but they do not." },
  { cmd: "nano total.js", why: "Price and quantity should be multiplied. Change the + to *, save with Ctrl+O, then exit with Ctrl+X." },
  { cmd: "node total.js", why: "Run it again. Both values should now be 15." },
];

find(304).terminal.steps[0].why =
  "Open todo.txt in nano. Add this line: [ ] label the wires. Then press Ctrl+O to save and Ctrl+X to exit.";
find(304).terminal.steps[2].why =
  "Naming a new file opens an empty buffer. Type batteries, save with Ctrl+O, and exit with Ctrl+X.";

// [lesson, step index, text the real output must contain, hint when it does not]
const checks = [
  [101, 3, "hello-cli", "Make the folder first with: mkdir hello-cli"],
  [101, 5, "/hello-cli", "Go into the folder first with: cd hello-cli"],
  [102, 1, "notes.txt", 'Create the file first with: echo "Hello, terminal!" > notes.txt'],
  [102, 2, "Hello, terminal!", "The file should hold your greeting. Run the echo command again."],
  [102, 5, "app.js", "Create src and src/app.js first."],
  [103, 4, "[main", "Nothing was staged. Run git add . and then commit again."],
  [103, 5, "first commit", "Make the commit first, then look at the history."],
  [104, 3, "Program.cs", "Create the project, then enter it with: cd hello"],
  [104, 4, "Hello, World!", "You should be inside the hello folder. Check with: pwd"],
  [104, 5, "Hello, World!", "You should be inside the hello folder. Check with: pwd"],
  [106, 3, "temperature 21.4 C", "Save the reading into the file first."],
  [106, 4, "reading log.txt", "Create the file first, with quotes around the whole path."],
  [107, 1, "weather-station", "Set the variable first, with no spaces: PROJECT=weather-station"],
  [107, 5, "Project: weather-station", "Write README.txt first, using the variable inside double quotes."],
  [109, 4, "Project check finished", "The script needs permission to run: chmod +x check-project.sh"],
  [110, 3, "Project: weather-station", "Run the script first with: ./make-report.sh"],
  [111, 2, "dayjs@", "Install the package first with: npm install dayjs"],
  [111, 3, "dayjs", "Install the package first with: npm install dayjs"],
  [111, 4, "dayjs", "Install the package first with: npm install dayjs"],
  [112, 4, "Name: colorama", "Install it first with: pip install colorama==0.4.6"],
  [112, 5, "colorama", "Install it first with: pip install colorama==0.4.6"],
  [113, 2, "Setting up tree", "Refresh the package list first with: sudo apt-get update"],
  [113, 3, "2.1.1-2", "Install tree first with: sudo apt-get install -y tree"],
  [113, 5, "No packages found", "Remove tree first with: sudo apt-get remove -y tree"],
  [114, 3, "Git.Git", "Install it first with: winget install --id Git.Git --exact"],
  [115, 3, "Successfully installed", "Turn on the environment first with: source .venv/bin/activate"],
  [115, 4, "pytest==8.1.1", "Install from the file first with: pip install -r requirements.txt"],
  [116, 2, "dayjs@1.11.11", "Do the clean install first with: npm ci"],
  [117, 3, "Build succeeded", "Enter the project first with: cd greeting"],
  [117, 4, "app.dll", "Build the project first with: dotnet build"],
  [117, 5, "Hello, World!", "Enter the project first with: cd greeting"],
  [118, 3, "Build succeeded", "There is still an error. Add ; to the end of line 2 in nano Program.cs, and save with Ctrl+O."],
  [118, 4, "Fixed and built", "The program must build before it can run."],
  [119, 4, "actual: 15", "The total is still wrong. In nano total.js change price + quantity to price * quantity, and save with Ctrl+O."],
  [120, 3, "ms-dotnettools.csdevkit", "Install the extension first."],
  [120, 4, "publisher", "Install the extension first."],
  [121, 3, "app.dll", "Build it first with: npm run build"],
  [122, 2, "app.dll", "Build it first with: npm run build"],
  [122, 3, "42", "Build it first with: npm run build"],
  [301, 4, "ideas.txt", "Move into the folder first with: cd Documents"],
  [303, 4, "scratch.txt", "Create the file first with: touch scratch.txt"],
  [304, 1, "label the wires", "Your new line is not in the file yet. Open nano todo.txt, add it, and save with Ctrl+O."],
  [304, 3, "batteries", "The file is not saved yet. Open nano groceries.txt, type batteries, and save with Ctrl+O."],
  [305, 2, "line two", "Add the second line with >> so the first one is kept."],
  [305, 4, "listing.txt", "Save the list first with: ls > listing.txt"],
  [311, 3, "-rwxr-xr-x", "Add the permission first with: chmod +x backup.sh"],
  [312, 2, "-rw-------", "Set the permission first with: chmod 600 notes.txt"],
  [312, 4, "-rw-r--r--", "Change it back first with: sudo chmod 644 notes.txt"],
  [315, 2, "pi-node", "Connect to the other Pi first with: ssh pi@pi-node"],
  [316, 1, "greenhouse", "Connect to the other Pi first with: ssh pi@pi-node"],
  [316, 2, "temp,humidity", "Connect to the other Pi first with: ssh pi@pi-node"],
  [316, 4, "raspberrypi", "You are still on the other Pi. Leave it with: exit"],
  [318, 1, "bob:", "Create the user first with: sudo adduser bob"],
  [318, 3, "bob", "Switch to bob first with: sudo su - bob"],
  [320, 3, "100M", "Make the backup first with the dd command."],
];
for (const [id, index, text, hint] of checks) {
  const step = find(id).terminal.steps[index];
  if (!step) throw new Error(`Lesson ${id} has no step ${index}`);
  step.expect = { text, hint };
}

const serialized = JSON.stringify(data, null, 2) + "\n";
fs.writeFileSync(FE, serialized);
fs.writeFileSync(BE, serialized);
console.log(`Added ${checks.length} evidence checks; repaired lessons 103, 119 and 304.`);
