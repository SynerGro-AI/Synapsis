# Known issues

A running log of errors found while building Synapsis. Newest first. Move an
entry to **Resolved** when it is fixed, with the commit that fixed it.

## Open

### 1. Cloudflare is connected to a different repository than the one we push to

- **Found:** 2026-11-21. **Cause confirmed:** 2026-12-24.
- **Effect:** Commits after `ad786d6` are not on https://synapsis.school. The
  first one missing is `68487fd` (feedback prompt after finishing a lesson).
- **Evidence:** In Cloudflare, Workers & Pages → synapsis → Settings → Builds
  lists the Git repository as `SynerGro-AI/Synapsis`. The local `origin` is
  `jmwilson2019/Synapsis`. `SynerGro-AI/Synapsis` stops at `ad786d6`, which is
  also the last version that went live (2026-10-04).
- **Also shown on that page:** "Error fetching GitHub User or Organization
  details. This may cause deployments to fail." The Cloudflare GitHub app may
  need to be re-authorized, so a push alone might not be enough.
- **Fix (choose one):**
  - Push `main` to `SynerGro-AI/Synapsis`, or
  - In Cloudflare, disconnect that repository and connect
    `jmwilson2019/Synapsis`, production branch `main`.

### 2. No learner feedback has been received

- **Found:** 2026-11-21. **Rechecked:** 2026-12-24: 0 ratings, 0 comments.
- **Likely factor:** The prompt that asks for a rating is held up by issue 1.
- **Not yet proven:** A real submission has not been tested through to the
  database, so a fault in saving feedback has not been ruled out.

### 3. Wrangler sign-in is not visible to the assistant's terminal

- **Found:** 2026-12-24.
- **Effect:** `wrangler` reports an expired login in the assistant's terminal,
  even after a successful `wrangler login` in another one.
- **Workaround:** Use the D1 console in the Cloudflare dashboard.

### 4. Feedback export is switched off

- `GET /api/feedback/export` returns 404 until `ADMIN_USERNAME` is set on the
  Worker. This is by design.

## Resolved

- **Practice terminal: Git was partly simulated.** `git status` ignored edits to
  committed files, commit IDs were invented, and `diff`, `branch` and `merge`
  did not exist. Replaced by a working engine in `frontend/src/sim/git.ts`.
- **Practice terminal: editing a file changed the lesson itself.** Restarting a
  lesson kept the learner's edits instead of restoring the original files.
