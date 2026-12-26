# Known issues

A running log of errors found while building Synapsis. Newest first. Move an
entry to **Resolved** when it is fixed, with the commit that fixed it.

## Open

### 1. Cloudflare is connected to a different repository than the one we push to

- **Found:** 2026-11-21. **Cause confirmed:** 2026-12-24.
- **Status:** Worked around on 2026-12-24 by pushing `main` to both repositories;
  Cloudflare published it in under a minute. Still open because the two can
  drift apart again.
- **Effect:** Work pushed only to `jmwilson2019/Synapsis` never goes live. This
  held back `68487fd` (feedback prompt) from 2026-11-21 to 2026-12-24.
- **Evidence:** In Cloudflare, Workers & Pages → synapsis → Settings → Builds
  lists the Git repository as `SynerGro-AI/Synapsis`. The local `origin` is
  `jmwilson2019/Synapsis`.
- **Also shown on that page:** "Error fetching GitHub User or Organization
  details. This may cause deployments to fail." Builds still work for now.
- **To publish:** `git push origin main`, then `git push synergro main`.
- **Permanent fix:** In Cloudflare, disconnect that repository and connect
  `jmwilson2019/Synapsis`, production branch `main`.

### 2. No learner feedback has been received

- **Found:** 2026-11-21. **Rechecked:** 2026-12-24: 0 ratings, 0 comments.
- **Likely factor:** The prompt that asks for a rating was held up by issue 1
  until 2026-12-24.
- **Saving is not the cause.** On 2026-12-24 a rating sent through the real form
  was saved correctly by the real Worker code in a throwaway local database.
  Tested as a guest only, not while signed in.

### 3. Wrangler sign-in is not visible to the assistant's terminal

- **Found:** 2026-12-24.
- **Effect:** `wrangler` reports an expired login in the assistant's terminal,
  even after a successful `wrangler login` in another one.
- **Workaround:** Use the D1 console in the Cloudflare dashboard.

### 4. Feedback export is switched off

- `GET /api/feedback/export` returns 404 until `ADMIN_USERNAME` is set on the
  Worker. This is by design.

## Resolved

- **There were no assignments, only single lessons.** Grades 6-8 math now ends
  with a 20-question mission (lesson 615), played as a 3D starship game or as
  plain questions. New numbers each time; 14 of 20 finishes it. The questions are
  in `src/mission/questions.ts` and the 3D scene (Three.js) in `stage.ts`, which
  is only downloaded when someone plays. Not yet tried on a real phone.
- **Grades 6-12 math was only a "coming soon" card.** Lessons 601-614 and 621-637
  are open and come first in Math. Each was checked against two published sources
  and an outside calculator. Still closed: K-5, which needs its drawing.
- **Science had no lessons below university.** Lessons 841-854 (grades 6-8) and
  861-876 (grades 9-12) are open, checked the same way as math. K-5 science is
  not written yet.
- **Lessons explained the idea but did not show a solved problem first.** Every
  math, calculus and science lesson now has a worked example with different
  numbers from the learner's own. The text lives in `lesson-examples.cjs`.
- **Graphs appeared all at once and showed only the last 20 numbers.** They now
  draw themselves, and math programs can draw with `matplotlib.pyplot` (`plot`,
  `scatter`, `imshow`, `pause`) and use complex numbers. Lessons 722 and 723 draw
  any typed equation, including the Mandelbrot set. Not supported yet: numpy
  arrays, list slices and the rest of matplotlib, which give a clear error.
- **Math, calculus and science lessons were only checked by their author.** On
  2026-12-25 each was compared with at least two published sources, now linked in
  the lesson, and all 116 answers were recomputed with an outside calculator
  (api.mathjs.org). The answers were right. Nine passages were corrected, such
  as braking distance (not stopping distance) growing with the square of speed,
  and variance needing n − 1 for a sample.
- **Math, calculus and science lessons gave a rule but did not teach it.** All 46
  now explain what the idea is, how and why it works, where it is used, what each
  line of code does, and what the result means. The text lives in
  `frontend/scripts/add-lesson-concepts.cjs`, which must run last.
- **The rating pop-up could cover the next lesson.** It now closes when the
  learner moves on, and does not open if they already have.
- **Running math code sent phone users to another tab to see if it worked.** Run
  now stays in the code window and marks the lesson there. Working code is enough
  to finish; the learner's own answer is optional.
- **Graph points were open rings,** which in math means "not included". They are
  now solid dots, and a single number is shown as a number instead of a graph.
- **A beginner could not tell how to finish a math lesson.** Only a button at the
  bottom of the first tab completed it. Lessons now go Learn, Code, Run, Next
  lesson, every Run button checks the answer, and messages say which part to fix.
- **2·5 looked like 2.5.** Math, Calculus and Science lessons now use ×.
- **Finishing a math lesson also marked the next one complete.** Results are now
  tied to the lesson they came from. Lessons ticked by mistake before 2026-12-25
  stay ticked for people who were signed in.
- **Math answers could not be typed on an iPhone.** The answer box opened a number
  pad with no comma or minus sign. It now uses the normal keyboard.
- **Phones used a desktop code editor that does not support them.** Touch devices
  now get a light editor that works with the phone's own keyboard, undoes curly
  quotes and long dashes, and stays visible above the keys.
- **The circuit slid away while drawing a wire on a phone.** One finger now draws,
  taps and moves parts without moving the screen. Two fingers zoom and pan. A
  magnifier shows the pin hidden under the finger.
- **Wiring was nearly impossible on a phone.** Board pins are about 6px apart.
  Phones now show each lesson as steps (Parts, Wire, Code, Run) that you tap or
  swipe through, and wires are made by tapping large pin buttons.
- **Running code on a phone hid the circuit.** The Run step now shows the live
  circuit and the output together.
- **The code editor was small on short laptop screens.** At 1366×768 it went from
  about 97px to over 150px tall.
- **Forgetting a closing } showed a raw JavaScript error.** It now says what is
  missing. Checked with 14,731 broken versions of the lesson programs.
- **Lesson 103 could not be finished properly.** Its folder was empty, so the
  first commit failed and `git log` ended in an error. It now has a file.
- **Lesson 119 never fixed its bug.** It now has the learner correct the total.
- **Terminal steps passed when a command was only typed.** Key steps now check the
  real output (`frontend/scripts/add-terminal-evidence.cjs`).
- **Any program could pass a University math lesson.** Printing 5 and predicting 5
  was enough. The program's output must now be the right answer.
- **The code editor vanished on phones held sideways.** Landscape phones now get
  the mobile layout.

- **Practice terminal: Git was partly simulated.** `git status` ignored edits to
  committed files, commit IDs were invented, and `diff`, `branch` and `merge`
  did not exist. Replaced by a working engine in `frontend/src/sim/git.ts`.
- **Practice terminal: editing a file changed the lesson itself.** Restarting a
  lesson kept the learner's edits instead of restoring the original files.
