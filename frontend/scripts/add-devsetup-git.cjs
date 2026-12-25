// Idempotently publish the "Git in Practice" phase (lessons 123-130).
// Every command runs through the sandbox Git engine (src/sim/git.ts); `setup`
// commands build real starting history, and `expect` checks real output.
const fs = require("fs");
const path = require("path");

const FE = path.join(__dirname, "..", "public", "data");
const BE = path.join(__dirname, "..", "..", "backend", "Synapsys.Api", "Data");
const data = JSON.parse(fs.readFileSync(path.join(BE, "lessons.json"), "utf8"));

const phase = {
  id: "git_practice",
  track: "devsetup",
  name: "Git in Practice",
  range: "123-130",
  concepts: [
    "Reading diffs",
    "Staging on purpose",
    "Ignoring files",
    "Branches and merging",
    "Resolving conflicts",
    "Undoing mistakes",
  ],
};
data.phases = data.phases.filter((item) => item.id !== phase.id);
data.phases.splice(data.phases.findIndex((item) => item.id === "toolchain") + 1, 0, phase);

const credit =
  "Original Synapsis lesson. Paul McWhorter's command line and Linux learning resources — toptechboy.com; support at patreon.com/PaulMcWhorter";
const f = (content) => ({ type: "file", content });
const lesson = (id, title, description, intro, { seed, setup, steps }) => ({
  id,
  phase: phase.id,
  title,
  description,
  source: credit,
  kind: "terminal",
  terminal: {
    shell: "bash",
    user: "learner",
    host: "synapsis",
    cwd: "~/projects",
    intro,
    seed,
    ...(setup ? { setup } : {}),
    steps: steps.map(([cmd, why, text, hint]) => ({ cmd, why, ...(text ? { expect: { text, hint } } : {}) })),
  },
  featuredComponent: "terminal",
  circuit: { palette: [], required: [], notes: "" },
  codeTemplate: { language: "bash", starter: "" },
  hints: [],
  output: { initial: "", status: "" },
});

const lessons = [
  lesson(
    123,
    "See Exactly What Changed",
    "Git compares three places: your files, the staging area, and the last commit. git diff shows the lines that differ between your files and what is staged. A line starting with - was removed and a line starting with + was added. Reading the diff before every commit is one of the best habits a programmer can build.",
    "This sandbox has a working Git. It compares your real files, so the output depends on what you actually change.",
    {
      seed: { "station.py": f('sensor = "temperature"\ninterval = 60\nprint(sensor, interval)') },
      steps: [
        ["git init", "Start tracking this folder."],
        ["git add station.py", "Stage the file: choose it for the next commit."],
        ['git commit -m "add station script"', "Save the first snapshot.", "[main", "Stage the file first with: git add station.py"],
        ["nano station.py", "Change interval = 60 to interval = 30. Save with Ctrl+O, then exit with Ctrl+X."],
        ["git status", "Git notices the file no longer matches the last commit.", "modified:", "No change found yet. Open nano station.py, change 60 to 30, and save with Ctrl+O before you exit."],
        ["git diff", "Read the change: - is the old line, + is the new line.", "+interval = 30", "The diff should show +interval = 30. Open nano station.py, fix that line, and save with Ctrl+O."],
        ["git add station.py", "Stage the edit you just reviewed."],
        ['git commit -m "read every 30 seconds"', "Save it with a message that says what changed.", "1 file changed", "Nothing was staged. Run git add station.py, then commit again."],
        ["git log --oneline", "See both snapshots, newest first. The short code is each commit's ID."],
      ],
    },
  ),
  lesson(
    124,
    "Choose What Goes in a Commit",
    "You often change several files at once, but a good commit holds one idea. The staging area lets you pick. In git status -s the left column is staged and the right column is not, so 'M ' and ' M' mean different things. git diff --staged shows exactly what the next commit will contain.",
    "This project already has one commit. You will change two files but commit only one of them.",
    {
      seed: { "config.txt": f("name = roof"), "notes.txt": f("Installed on Monday") },
      setup: ["git init", "git add .", 'git commit -m "start weather station"'],
      steps: [
        ['echo "interval = 30" >> config.txt', "Add a setting. This change is ready to commit."],
        ['echo "Buy a longer cable" >> notes.txt', "Jot down a note. This one is not ready."],
        ["git status -s", "Both files show M in the right column: changed, not staged.", " M config.txt", "Add the setting to config.txt first."],
        ["git add config.txt", "Stage only the setting."],
        ["git status -s", "For config.txt, M moved to the left column: it is staged.", "M  config.txt", "Stage it with: git add config.txt"],
        ["git diff --staged", "Check exactly what the commit will contain.", "+interval = 30", "Stage config.txt first, then look again."],
        ['git commit -m "set the reading interval"', "Commit just that one idea.", "1 file changed", "Stage config.txt before you commit."],
        ["git add notes.txt", "Now stage the note, as if by mistake."],
        ["git restore --staged notes.txt", "Take it back out of the staging area. Your text is not lost."],
        ["git status -s", "The note is still changed, just not staged.", " M notes.txt", "Unstage it with: git restore --staged notes.txt"],
      ],
    },
  ),
  lesson(
    125,
    "Keep Files Out of Git",
    "Some files should never be committed: logs that change all day, build output, and above all passwords and API keys. List them in a file named .gitignore and Git stops offering them. Do this early. Ignoring a file does not remove it from commits you already made, so a leaked key must be replaced.",
    "The folder has a program, a log, and a file holding a pretend key. Only some of these belong in Git.",
    {
      seed: {
        "station.py": f('print("station ready")'),
        "readings.log": f("08:00 21.4\n09:00 21.8"),
        "api.env": f("API_KEY=pretend-key-for-practice"),
      },
      steps: [
        ["git init", "Start tracking the folder."],
        ["git status -s", "?? means untracked. Git is offering all three files.", "?? api.env", "Start the repository first with: git init"],
        ['echo "*.log" > .gitignore', "Ignore every file ending in .log. The * matches any name."],
        ['echo "api.env" >> .gitignore', "Use >> to add a second rule without erasing the first."],
        ["cat .gitignore", "Check that both rules are there.", "api.env", "Add the second rule with >> and look again."],
        ["git status -s", "The log and the key are gone from the list.", "?? .gitignore", "Create .gitignore first."],
        ["git check-ignore -v api.env", "Ask Git which rule hides this file, and on which line.", ".gitignore:2:api.env", "The rule should be on line 2 of .gitignore. Check it with: cat .gitignore"],
        ["git add .", "Now it is safe to stage everything."],
        ['git commit -m "add station and ignore rules"', "Commit the program and the rules.", "2 files changed", "Exactly two files should be committed: .gitignore and station.py."],
      ],
    },
  ),
  lesson(
    126,
    "Try an Idea on a Branch",
    "A branch is a separate line of work. You can try something risky, commit it, and switch back to find your original files untouched. A branch is only a name pointing at a commit, so making one is instant and costs almost nothing.",
    "main holds a working setup. Test a faster reading rate without putting it at risk.",
    {
      seed: { "config.txt": f("name = roof\ninterval = 60") },
      setup: ["git init", "git add .", 'git commit -m "working station"'],
      steps: [
        ["git branch", "List the branches. The * marks where you are."],
        ["git switch -c faster-readings", "Create a new branch and move onto it."],
        ["nano config.txt", "Change interval = 60 to interval = 10. Save with Ctrl+O, then exit with Ctrl+X."],
        ['git commit -am "try faster readings"', "-a stages files Git already tracks, so this adds and commits in one step.", "1 file changed", "No change found. Open nano config.txt, set interval = 10, and save with Ctrl+O."],
        ["cat config.txt", "On this branch the interval is 10.", "interval = 10", "Set interval = 10 in nano config.txt, save it, and commit again."],
        ["git switch main", "Go back to the working setup."],
        ["cat config.txt", "The file changed back. Your idea is safe on its own branch.", "interval = 60", "Move back first with: git switch main"],
        ["git diff main faster-readings", "Compare the two branches line by line.", "+interval = 10", "The branch needs a commit that sets interval = 10."],
        ["git log --oneline --all", "See the commits from every branch and where each name points."],
      ],
    },
  ),
  lesson(
    127,
    "Merge Finished Work",
    "Merging brings one branch's commits into another. If main has not moved, Git simply slides it forward, which is called a fast-forward. If both branches have new commits, Git combines them and records a merge commit with two parents. You will see both kinds here.",
    "A finished branch named alarm is waiting. Merge it, then build a second feature while main also moves on.",
    {
      seed: { "README.txt": f("Weather station") },
      setup: [
        "git init",
        "git add .",
        'git commit -m "start project"',
        "git switch -c alarm",
        'echo "alarm above 30 C" > alarm.txt',
        "git add .",
        'git commit -m "add heat alarm"',
        "git switch main",
      ],
      steps: [
        ["git log --oneline --all", "alarm is one commit ahead of main."],
        ["git merge alarm", "main has not moved, so Git fast-forwards.", "Fast-forward", "Make sure you are on main: git switch main"],
        ["git branch -d alarm", "The work is in main now, so the extra name can go."],
        ["git switch -c display", "Start the next feature."],
        ['echo "show temperature" > display.txt', "Create the feature's file."],
        ["git add display.txt", "Stage it."],
        ['git commit -m "add display"', "Commit it on the display branch.", "[display", "You should be on the display branch with display.txt staged."],
        ["git switch main", "Return to main."],
        ['echo "Built by Synapsis learners" >> README.txt', "Meanwhile, main gets its own change."],
        ['git commit -am "credit the builders"', "Now both branches have a new commit.", "[main", "Change README.txt on main first."],
        ["git merge display --no-edit", "Git combines both. --no-edit accepts the standard message.", "Merge made", "Both branches need a new commit before this merge."],
        ["git log --oneline", "The merge commit is on top, with both lines of work under it."],
      ],
    },
  ),
  lesson(
    128,
    "Resolve a Merge Conflict",
    "A conflict is not an error you caused. It means two people changed the same line, and Git will not guess who is right. It writes both versions into the file between <<<<<<<, ======= and >>>>>>> markers. You edit the file to say what it should, delete the markers, then add and commit.",
    "You set the interval to 30. Your teammate set the same line to 10. You both agree on 20, so make that the final answer.",
    {
      seed: { "config.txt": f("name = roof\ninterval = 60\nunit = C") },
      setup: [
        "git init",
        "git add .",
        'git commit -m "first settings"',
        "git switch -c teammate",
        'echo "name = roof" > config.txt',
        'echo "interval = 10" >> config.txt',
        'echo "unit = C" >> config.txt',
        'git commit -am "read every 10 seconds"',
        "git switch main",
        'echo "name = roof" > config.txt',
        'echo "interval = 30" >> config.txt',
        'echo "unit = C" >> config.txt',
        'git commit -am "read every 30 seconds"',
      ],
      steps: [
        ["git diff main teammate", "Look first: the same line differs on each branch."],
        ["git merge teammate", "Git stops and asks for your decision.", "CONFLICT", "Merge from main: git switch main"],
        ["git status", "It names the file that needs you."],
        ["cat config.txt", "HEAD is your version. The part below ======= is your teammate's.", "<<<<<<<", "Run git merge teammate first."],
        ["nano config.txt", "Delete all three marker lines and both old values. Write interval = 20. Save with Ctrl+O, then Ctrl+X."],
        ["grep interval config.txt", "Exactly one interval line should be left.", "interval = 20", "It should read interval = 20. Edit it with nano config.txt and save with Ctrl+O."],
        ["wc -l config.txt", "Three lines means no markers were left behind.", "3 config.txt", "The finished file has only three lines: name, interval and unit. Remove the marker lines with nano config.txt."],
        ["git add config.txt", "Adding the file tells Git the conflict is settled."],
        ['git commit -m "agree on 20 seconds"', "Finish the merge.", "[main", "Settle the conflict first: fix the file, then git add config.txt"],
        ["git log --oneline", "Both people's work is in the history, plus your decision."],
      ],
    },
  ),
  lesson(
    129,
    "Undo Mistakes Safely",
    "Git gives you a way back for each kind of mistake. git restore throws away edits you have not committed, so use it with care: those edits are gone. git revert undoes an old commit by adding a new one that does the opposite. Nothing is erased, which makes revert the safe choice for work you have already shared.",
    "One of the commits here broke the settings. Find it and undo it without losing the good work that came after.",
    {
      seed: { "config.txt": f("name = roof\ninterval = 60"), "notes.txt": f("Installed on Monday") },
      setup: [
        "git init",
        "git add .",
        'git commit -m "working station"',
        'echo "name = roof" > config.txt',
        'echo "interval = banana" >> config.txt',
        'git commit -am "update interval"',
        'echo "Checked the cable" >> notes.txt',
        'git commit -am "add cable note"',
      ],
      steps: [
        ['echo "oops" > notes.txt', "A single > replaced the whole file. That was a mistake."],
        ["git diff", "See what was lost.", "-Installed on Monday", "Overwrite notes.txt first."],
        ["git restore notes.txt", "Bring back the last committed version."],
        ["cat notes.txt", "Your notes are back.", "Checked the cable", "Recover them with: git restore notes.txt"],
        ["git log --oneline", "Now find the commit that broke the settings."],
        ["git show HEAD~1", "HEAD~1 means one commit before the latest. There is the banana.", "+interval = banana", "Look one commit before the newest one."],
        ["git revert --no-edit HEAD~1", "Add a new commit that undoes only that one.", "Revert", "Your files need to be clean first. Check with: git status"],
        ["cat config.txt", "The interval is fixed.", "interval = 60", "Undo the bad commit with: git revert --no-edit HEAD~1"],
        ["cat notes.txt", "The later note survived.", "Checked the cable", "Recover it with: git restore notes.txt"],
        ["git log --oneline", "The mistake and its fix are both on record."],
      ],
    },
  ),
  lesson(
    130,
    "Capstone: Handle an Interruption",
    "Real work gets interrupted. You are halfway through one change when something urgent comes up. git stash shelves unfinished edits so you can start clean, and git stash pop brings them back. This lesson joins stash, branch, commit, merge and history into the routine professionals use every day.",
    "You are partway through editing notes.txt when a teammate asks for a low-battery alert right away.",
    {
      seed: { "notes.txt": f("Installed on Monday"), "station.py": f('print("station ready")') },
      setup: ["git init", "git add .", 'git commit -m "working station"', 'echo "Half-finished thought" >> notes.txt'],
      steps: [
        ["git status -s", "Your unfinished edit is still here.", " M notes.txt", "The unfinished edit should be in notes.txt. Reset the lesson to start again."],
        ["git stash", "Shelve it without committing.", "Saved working directory", "There must be an edit to shelve."],
        ["git status", "Everything is clean, so you can start the urgent work.", "working tree clean", "Shelve your edit first with: git stash"],
        ["git switch -c battery-alert", "Give the urgent work its own branch."],
        ['echo "alert below 20 percent" > battery.txt', "Build the feature."],
        ["git add battery.txt", "Stage it."],
        ['git commit -m "add low battery alert"', "Commit it.", "[battery-alert", "Stage battery.txt on the battery-alert branch first."],
        ["git switch main", "Go back to main."],
        ["git merge battery-alert", "Bring the feature in.", "Fast-forward", "Commit the feature on battery-alert, then switch to main."],
        ["git branch -d battery-alert", "Tidy up the finished branch."],
        ["git stash pop", "Take your unfinished edit back off the shelf.", "Dropped", "Shelve an edit with git stash before you pop it."],
        ["cat notes.txt", "Right where you left off.", "Half-finished thought", "Bring it back with: git stash pop"],
        ['git commit -am "finish installation notes"', "Finish what you started.", "1 file changed", "Bring your edit back first with: git stash pop"],
        ["git log --oneline", "Three clean commits, each holding one idea."],
      ],
    },
  ),
];

const ids = new Set(lessons.map((item) => item.id));
data.lessons = data.lessons.filter((item) => !ids.has(item.id));
const insertAt = data.lessons.findIndex((item) => item.id > 130);
data.lessons.splice(insertAt < 0 ? data.lessons.length : insertAt, 0, ...lessons);

const serialized = JSON.stringify(data, null, 2) + "\n";
fs.writeFileSync(path.join(FE, "lessons.json"), serialized);
fs.writeFileSync(path.join(BE, "lessons.json"), serialized);
console.log(`Published Git lessons 123-130; catalog now has ${data.lessons.length} lessons.`);
