// A small but genuine Git for the practice terminal. Commits are immutable
// snapshots with real SHA-1 object ids; status, diff and merge are computed by
// comparing the HEAD, index and working-tree snapshots — nothing is scripted.
// Not implemented: remotes, rebase, rename detection, combined conflict diffs.

import type { FsDir, FsFile } from "./shell";

interface Blob {
  content: string;
  exec: boolean;
}
type Tree = Map<string, Blob>;

interface Commit {
  hash: string;
  tree: Tree;
  parents: string[];
  author: string;
  /** When the change was written; `--amend` keeps it. */
  authorTime: number;
  /** When this commit object was made; history is ordered by it. */
  time: number;
  zone: string;
  message: string;
}

interface Hunk {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
}

interface FileChange {
  path: string;
  before?: Blob;
  after?: Blob;
}

export interface GitContext {
  /** Directory the learner is in, relative to the repository root ("" at the root). */
  prefix: string;
  /** Absolute path of the repository root, for messages. */
  rootPath: string;
  user: string;
  config: Map<string, string>;
  now: () => Date;
}

const NOT_AVAILABLE = new Set(["push", "pull", "fetch", "clone", "remote"]);
const NULL_HASH = "0000000";

// ---- object hashing ------------------------------------------------------

function sha1(bytes: Uint8Array): string {
  const length = bytes.length;
  const padded = new Uint8Array((((length + 8) >> 6) + 1) * 64);
  padded.set(bytes);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(length / 0x20000000));
  view.setUint32(padded.length - 4, (length << 3) >>> 0);
  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Uint32Array(80);
  const rotate = (x: number, n: number) => (x << n) | (x >>> (32 - n));
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 80; i++) w[i] = rotate(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let [a, b, c, d, e] = h;
    for (let i = 0; i < 80; i++) {
      const [f, k] =
        i < 20
          ? [(b & c) | (~b & d), 0x5a827999]
          : i < 40
            ? [b ^ c ^ d, 0x6ed9eba1]
            : i < 60
              ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc]
              : [b ^ c ^ d, 0xca62c1d6];
      const next = (rotate(a, 5) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = rotate(b, 30);
      b = a;
      a = next;
    }
    [a, b, c, d, e].forEach((value, i) => {
      h[i] = (h[i] + value) >>> 0;
    });
  }
  return h.map((value) => value.toString(16).padStart(8, "0")).join("");
}

const encoder = new TextEncoder();

function objectHash(type: string, body: Uint8Array): string {
  const header = encoder.encode(`${type} ${body.length}\0`);
  const bytes = new Uint8Array(header.length + body.length);
  bytes.set(header);
  bytes.set(body, header.length);
  return sha1(bytes);
}

/**
 * The sandbox shell stores `echo hi > f` without the final newline a real shell
 * writes, so Git compares and hashes text as though that newline were present.
 */
const text = (content: string) => (content && !content.endsWith("\n") ? `${content}\n` : content);
const toLines = (blob?: Blob) => (blob?.content ? text(blob.content).slice(0, -1).split("\n") : []);
const blobHash = (blob: Blob) => objectHash("blob", encoder.encode(text(blob.content)));
const sameBlob = (a?: Blob, b?: Blob) =>
  a === b || (!!a && !!b && a.exec === b.exec && text(a.content) === text(b.content));
const modeOf = (blob: Blob) => (blob.exec ? "100755" : "100644");

function treeHash(tree: Tree, prefix = ""): string {
  const files = new Map<string, Blob>();
  const folders = new Set<string>();
  for (const [path, blob] of tree) {
    if (!path.startsWith(prefix)) continue;
    const rest = path.slice(prefix.length);
    const slash = rest.indexOf("/");
    if (slash < 0) files.set(rest, blob);
    else folders.add(rest.slice(0, slash));
  }
  const entries = [
    ...[...files].map(([name, blob]) => ({ name, key: name, mode: modeOf(blob), hash: blobHash(blob) })),
    ...[...folders].map((name) => ({
      name,
      key: `${name}/`,
      mode: "40000",
      hash: treeHash(tree, `${prefix}${name}/`),
    })),
  ].sort((a, b) => (a.key < b.key ? -1 : 1));
  const chunks: number[] = [];
  for (const entry of entries) {
    chunks.push(...encoder.encode(`${entry.mode} ${entry.name}\0`));
    for (let i = 0; i < 40; i += 2) chunks.push(parseInt(entry.hash.slice(i, i + 2), 16));
  }
  return objectHash("tree", Uint8Array.from(chunks));
}

// ---- line diff + three-way merge ----------------------------------------

function diffLines(a: string[], b: string[]): Hunk[] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const n = endA - start;
  const m = endB - start;
  if (!n && !m) return [];
  const hunks: Hunk[] = [];
  if (n * m > 4_000_000) {
    hunks.push({ a0: start, a1: endA, b0: start, b1: endB });
  } else {
    // common[i][j] = longest common subsequence of the two remaining tails.
    const width = m + 1;
    const common = new Uint32Array((n + 1) * width);
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--)
        common[i * width + j] =
          a[start + i] === b[start + j]
            ? common[(i + 1) * width + j + 1] + 1
            : Math.max(common[(i + 1) * width + j], common[i * width + j + 1]);
    let i = 0;
    let j = 0;
    let open: Hunk | null = null;
    while (i < n || j < m) {
      if (i < n && j < m && a[start + i] === b[start + j]) {
        open = null;
        i++;
        j++;
        continue;
      }
      if (!open) {
        open = { a0: start + i, a1: start + i, b0: start + j, b1: start + j };
        hunks.push(open);
      }
      if (i < n && (j >= m || common[(i + 1) * width + j] >= common[i * width + j + 1])) {
        i++;
        open.a1++;
      } else {
        j++;
        open.b1++;
      }
    }
  }
  // Slide pure insertions/deletions down over repeated lines, as Git does.
  hunks.forEach((hunk, index) => {
    const limit = hunks[index + 1]?.a0 ?? a.length;
    const lines = hunk.a0 === hunk.a1 ? b : hunk.b0 === hunk.b1 ? a : null;
    if (!lines) return;
    const [from, to] = lines === b ? (["b0", "b1"] as const) : (["a0", "a1"] as const);
    while (hunk.a1 < limit - (hunks[index + 1] ? 1 : 0) && lines[hunk[from]] === lines[hunk[to]]) {
      hunk.a0++;
      hunk.a1++;
      hunk.b0++;
      hunk.b1++;
    }
  });
  return hunks;
}

function mergeLines(
  base: string[],
  ours: string[],
  theirs: string[],
  labels: [string, string],
): { lines: string[]; conflict: boolean } {
  const tagged = [
    ...diffLines(base, ours).map((hunk) => ({ side: 0, hunk })),
    ...diffLines(base, theirs).map((hunk) => ({ side: 1, hunk })),
  ].sort((x, y) => x.hunk.a0 - y.hunk.a0 || x.hunk.a1 - y.hunk.a1);
  const out: string[] = [];
  let conflict = false;
  let at = 0;
  const shift = [0, 0]; // how far each side's line numbers have drifted from base
  for (let i = 0; i < tagged.length; ) {
    const from = tagged[i].hunk.a0;
    let to = tagged[i].hunk.a1;
    const sides = new Set<number>();
    const drift = [...shift];
    while (i < tagged.length && (tagged[i].hunk.a0 <= to || !sides.size)) {
      const { side, hunk } = tagged[i++];
      sides.add(side);
      to = Math.max(to, hunk.a1);
      drift[side] += hunk.b1 - hunk.b0 - (hunk.a1 - hunk.a0);
    }
    out.push(...base.slice(at, from));
    const mine = ours.slice(from + shift[0], to + drift[0]);
    const other = theirs.slice(from + shift[1], to + drift[1]);
    if (sides.size === 1) {
      out.push(...(sides.has(0) ? mine : other));
    } else {
      let head = 0;
      while (head < mine.length && head < other.length && mine[head] === other[head]) head++;
      let tail = 0;
      while (
        tail < mine.length - head &&
        tail < other.length - head &&
        mine[mine.length - 1 - tail] === other[other.length - 1 - tail]
      )
        tail++;
      out.push(...mine.slice(0, head));
      if (head + tail < Math.max(mine.length, other.length)) {
        conflict = true;
        out.push(
          `<<<<<<< ${labels[0]}`,
          ...mine.slice(head, mine.length - tail),
          "=======",
          ...other.slice(head, other.length - tail),
          `>>>>>>> ${labels[1]}`,
        );
      }
      out.push(...mine.slice(mine.length - tail));
    }
    at = to;
    shift[0] = drift[0];
    shift[1] = drift[1];
  }
  out.push(...base.slice(at));
  return { lines: out, conflict };
}

// ---- output formatting ---------------------------------------------------

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function changesBetween(before: Tree, after: Tree): FileChange[] {
  return [...new Set([...before.keys(), ...after.keys()])]
    .sort()
    .filter((path) => !sameBlob(before.get(path), after.get(path)))
    .map((path) => ({ path, before: before.get(path), after: after.get(path) }));
}

function countLines(change: FileChange): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const hunk of diffLines(toLines(change.before), toLines(change.after))) {
    added += hunk.b1 - hunk.b0;
    removed += hunk.a1 - hunk.a0;
  }
  return { added, removed };
}

function summary(changes: FileChange[]): string[] {
  let added = 0;
  let removed = 0;
  for (const change of changes) {
    const count = countLines(change);
    added += count.added;
    removed += count.removed;
  }
  let line = ` ${plural(changes.length, "file")} changed`;
  if (added || !removed) line += `, ${plural(added, "insertion")}(+)`;
  if (removed || !added) line += `, ${plural(removed, "deletion")}(-)`;
  const out = [line];
  for (const { path, before, after } of changes) {
    if (!before && after) out.push(` create mode ${modeOf(after)} ${path}`);
    else if (before && !after) out.push(` delete mode ${modeOf(before)} ${path}`);
    else if (before && after && before.exec !== after.exec)
      out.push(` mode change ${modeOf(before)} => ${modeOf(after)} ${path}`);
  }
  return out;
}

function stat(changes: FileChange[]): string[] {
  if (!changes.length) return [];
  const rows = changes.map((change) => ({ path: change.path, ...countLines(change) }));
  const nameWidth = Math.max(...rows.map((row) => row.path.length));
  const largest = Math.max(...rows.map((row) => row.added + row.removed));
  const countWidth = String(largest).length;
  const room = Math.max(10, 80 - nameWidth - countWidth - 5);
  const scale = largest > room ? room / largest : 1;
  const bar = (count: number) => (count ? Math.max(1, Math.round(count * scale)) : 0);
  return [
    ...rows.map((row) => {
      const total = row.added + row.removed;
      const graph = "+".repeat(bar(row.added)) + "-".repeat(bar(row.removed));
      return ` ${row.path.padEnd(nameWidth)} | ${String(total).padStart(countWidth)}${graph ? ` ${graph}` : ""}`;
    }),
    ...summary(changes),
  ];
}

function patch(changes: FileChange[]): string[] {
  const out: string[] = [];
  for (const { path, before, after } of changes) {
    out.push(`diff --git a/${path} b/${path}`);
    const oldHash = before ? blobHash(before).slice(0, 7) : NULL_HASH;
    const newHash = after ? blobHash(after).slice(0, 7) : NULL_HASH;
    let suffix = "";
    if (!before && after) out.push(`new file mode ${modeOf(after)}`);
    else if (before && !after) out.push(`deleted file mode ${modeOf(before)}`);
    else if (before && after) {
      if (before.exec !== after.exec) out.push(`old mode ${modeOf(before)}`, `new mode ${modeOf(after)}`);
      else suffix = ` ${modeOf(after)}`;
    }
    if (oldHash !== newHash) out.push(`index ${oldHash}..${newHash}${suffix}`);
    const a = toLines(before);
    const b = toLines(after);
    const hunks = diffLines(a, b);
    if (!hunks.length) continue;
    out.push(before ? `--- a/${path}` : "--- /dev/null", after ? `+++ b/${path}` : "+++ /dev/null");
    for (let i = 0; i < hunks.length; ) {
      // Hunks whose three-line contexts touch are shown together.
      let last = i;
      while (last + 1 < hunks.length && hunks[last + 1].a0 - hunks[last].a1 <= 6) last++;
      const fromA = Math.max(0, hunks[i].a0 - 3);
      const fromB = hunks[i].b0 - (hunks[i].a0 - fromA);
      const toA = Math.min(a.length, hunks[last].a1 + 3);
      const toB = hunks[last].b1 + (toA - hunks[last].a1);
      const range = (start: number, end: number) => {
        const count = end - start;
        return `${count ? start + 1 : start}${count === 1 ? "" : `,${count}`}`;
      };
      let heading = "";
      for (let row = fromA - 1; row >= 0 && !heading; row--)
        if (/^[A-Za-z_$]/.test(a[row])) heading = ` ${a[row].slice(0, 80).trimEnd()}`;
      out.push(`@@ -${range(fromA, toA)} +${range(fromB, toB)} @@${heading}`);
      let row = fromA;
      for (; i <= last; i++) {
        const hunk = hunks[i];
        while (row < hunk.a0) out.push(` ${a[row++]}`);
        while (row < hunk.a1) out.push(`-${a[row++]}`);
        for (let added = hunk.b0; added < hunk.b1; added++) out.push(`+${b[added]}`);
      }
      while (row < toA) out.push(` ${a[row++]}`);
    }
  }
  return out;
}

// ---- the repository ------------------------------------------------------

export class GitRepo {
  private root: FsDir;
  private commits = new Map<string, Commit>();
  private branches = new Map<string, string>();
  private branch: string | null = "main";
  private detachedAt = "";
  private index: Tree = new Map();
  private merging: { head: string; message: string } | null = null;
  private conflicts = new Map<string, string>();
  private stashes: { commit: Commit; index: Tree }[] = [];
  private lastTime = 0;

  constructor(root: FsDir) {
    this.root = root;
  }

  run(args: string[], ctx: GitContext): string[] {
    const [command, ...rest] = args;
    switch (command) {
      case "status":
        return this.status(rest, ctx);
      case "add":
        return this.add(rest, ctx);
      case "rm":
        return this.remove(rest, ctx);
      case "commit":
        return this.commit(rest, ctx);
      case "log":
        return this.log(rest);
      case "show":
        return this.show(rest);
      case "diff":
        return this.diff(rest, ctx);
      case "branch":
        return this.branchCommand(rest, ctx);
      case "switch":
      case "checkout":
        return this.switchTo(command, rest, ctx);
      case "restore":
        return this.restore(rest, ctx);
      case "reset":
        return this.reset(rest, ctx);
      case "revert":
        return this.revert(rest, ctx);
      case "merge":
        return this.merge(rest, ctx);
      case "stash":
        return this.stash(rest, ctx);
      case "check-ignore":
        return this.checkIgnore(rest, ctx);
      default:
        return NOT_AVAILABLE.has(command)
          ? [`git ${command}: not available here — this practice sandbox has no network or remote repository.`]
          : [`git: '${command}' is not a git command. See 'git --help'.`];
    }
  }

  // ---- snapshots ---------------------------------------------------------

  private headHash(): string {
    return this.branch === null ? this.detachedAt : (this.branches.get(this.branch) ?? "");
  }

  private headTree(): Tree {
    return this.commits.get(this.headHash())?.tree ?? new Map();
  }

  private moveHead(hash: string): void {
    if (this.branch === null) this.detachedAt = hash;
    else this.branches.set(this.branch, hash);
  }

  private readWorktree(): Tree {
    const out: Tree = new Map();
    const walk = (node: FsDir, prefix: string) => {
      for (const [name, child] of Object.entries(node.children)) {
        if (!prefix && name === ".git") continue;
        if (child.type === "dir") walk(child, `${prefix}${name}/`);
        else out.set(prefix + name, { content: child.content, exec: !!((child.mode ?? 0o644) & 0o100) });
      }
    };
    walk(this.root, "");
    return out;
  }

  private writeFile(path: string, blob?: Blob): void {
    const parts = path.split("/");
    const leaf = parts.pop()!;
    const trail: FsDir[] = [this.root];
    for (const part of parts) {
      const parent = trail[trail.length - 1];
      let next = parent.children[part];
      if (next?.type !== "dir") {
        if (!blob) return;
        next = { type: "dir", children: {} };
        parent.children[part] = next;
      }
      trail.push(next);
    }
    const folder = trail[trail.length - 1];
    if (blob) {
      const written: FsFile = { type: "file", content: blob.content, mode: blob.exec ? 0o755 : 0o644 };
      folder.children[leaf] = written;
      return;
    }
    delete folder.children[leaf];
    // Git tracks files, not folders: a folder emptied by Git disappears.
    for (let i = trail.length - 1; i > 0 && !Object.keys(trail[i].children).length; i--)
      delete trail[i - 1].children[parts[i - 1]];
  }

  /** Untracked files that no .gitignore rule hides. */
  private untracked(work: Tree): string[] {
    return [...work.keys()].filter((path) => !this.index.has(path) && !this.ignoredBy(path)).sort();
  }

  private ignoredBy(path: string): { line: number; pattern: string } | null {
    const source = this.root.children[".gitignore"];
    if (source?.type !== "file") return null;
    let verdict: { line: number; pattern: string } | null = null;
    source.content.split("\n").forEach((raw, row) => {
      const pattern = raw.trim();
      if (!pattern || pattern.startsWith("#")) return;
      const negated = pattern.startsWith("!");
      let body = negated ? pattern.slice(1) : pattern;
      const folderOnly = body.endsWith("/");
      if (folderOnly) body = body.slice(0, -1);
      const anchored = body.includes("/");
      const regex = body
        .replace(/^\//, "")
        .replace(/[.+^${}()|\\]/g, "\\$&")
        .replace(/\*\*\/|\*\*|\*|\?/g, (glob) =>
          glob === "**/" ? "(?:.*/)?" : glob === "**" ? ".*" : glob === "*" ? "[^/]*" : "[^/]",
        );
      let matcher: RegExp;
      try {
        matcher = new RegExp(`${anchored ? "^" : "(?:^|/)"}${regex}${folderOnly ? "/" : "(?:/|$)"}`);
      } catch {
        return;
      }
      if (matcher.test(path)) verdict = negated ? null : { line: row + 1, pattern };
    });
    return verdict;
  }

  // ---- names and paths ---------------------------------------------------

  private resolveRevision(name: string): string | null {
    const match = name.match(/^(.*?)((?:~\d*|\^\d*)*)$/);
    if (!match) return null;
    const base = match[1] || "HEAD";
    let hash =
      base === "HEAD" || base === "@"
        ? this.headHash()
        : (this.branches.get(base) ??
          (/^[0-9a-f]{4,40}$/.test(base)
            ? ([...this.commits.keys()].filter((key) => key.startsWith(base)).length === 1
                ? [...this.commits.keys()].find((key) => key.startsWith(base))!
                : "")
            : ""));
    for (const step of match[2].match(/~\d*|\^\d*/g) ?? []) {
      const count = step.length > 1 ? Number(step.slice(1)) : 1;
      if (step[0] === "~") for (let i = 0; i < count; i++) hash = this.commits.get(hash)?.parents[0] ?? "";
      else if (count) hash = this.commits.get(hash)?.parents[count - 1] ?? "";
    }
    return hash && this.commits.has(hash) ? hash : null;
  }

  private toRepoPath(argument: string, ctx: GitContext): string | null {
    const parts = argument.startsWith("/") ? [] : ctx.prefix.split("/").filter(Boolean);
    let source = argument;
    if (argument.startsWith("/")) {
      if (argument !== ctx.rootPath && !argument.startsWith(`${ctx.rootPath}/`)) return null;
      source = argument.slice(ctx.rootPath.length);
    }
    for (const part of source.split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") {
        if (!parts.length) return null;
        parts.pop();
      } else parts.push(part);
    }
    return parts.join("/");
  }

  /** Resolve path arguments against known paths; the first unmatched one is an error. */
  private select(specs: string[], known: Iterable<string>, ctx: GitContext): { paths: string[]; missing?: string } {
    const candidates = [...new Set(known)].sort();
    const picked = new Set<string>();
    for (const spec of specs) {
      const target = this.toRepoPath(spec, ctx);
      const hits =
        target === null
          ? []
          : candidates.filter((path) => !target || path === target || path.startsWith(`${target}/`));
      if (!hits.length && target !== "") return { paths: [], missing: spec };
      hits.forEach((path) => picked.add(path));
    }
    return { paths: [...picked].sort() };
  }

  private relative(path: string, ctx: GitContext): string {
    if (!ctx.prefix) return path;
    const from = ctx.prefix.split("/");
    const to = path.split("/");
    while (from.length && to.length > 1 && from[0] === to[0]) {
      from.shift();
      to.shift();
    }
    return "../".repeat(from.length) + to.join("/");
  }

  private unknownOption(command: string, option: string): string[] {
    return [`git ${command}: option '${option}' is not supported in this practice sandbox.`];
  }

  // ---- status ------------------------------------------------------------

  private status(args: string[], ctx: GitContext): string[] {
    const short = args.some((arg) => arg === "-s" || arg === "--short");
    const unknown = args.find((arg) => arg.startsWith("-") && arg !== "-s" && arg !== "--short");
    if (unknown) return this.unknownOption("status", unknown);

    const work = this.readWorktree();
    const plain = (change: FileChange) => !this.conflicts.has(change.path);
    const staged = changesBetween(this.headTree(), this.index).filter(plain);
    const unstaged = changesBetween(this.index, work).filter(
      (change) => this.index.has(change.path) && plain(change),
    );
    // Git collapses a folder with nothing tracked inside it to "folder/".
    const untracked = [
      ...new Set(
        this.untracked(work)
          .filter((path) => !this.conflicts.has(path))
          .map((path) => {
            const parts = path.split("/");
            for (let i = 1; i < parts.length; i++) {
              const folder = `${parts.slice(0, i).join("/")}/`;
              if (![...this.index.keys()].some((tracked) => tracked.startsWith(folder))) return folder;
            }
            return path;
          }),
      ),
    ];
    const show = (path: string) => this.relative(path, ctx);
    const unmerged = [...this.conflicts].sort(([a], [b]) => (a < b ? -1 : 1));

    if (short) {
      const codes = new Map<string, [string, string]>();
      const letter = (change: FileChange) => (!change.before ? "A" : !change.after ? "D" : "M");
      for (const change of staged) codes.set(change.path, [letter(change), " "]);
      for (const change of unstaged)
        codes.set(change.path, [codes.get(change.path)?.[0] ?? " ", letter(change)]);
      const conflictCode: Record<string, string> = {
        "both modified": "UU",
        "both added": "AA",
        "deleted by us": "DU",
        "deleted by them": "UD",
      };
      return [
        ...[
          ...[...codes].map(([path, code]) => ({ path, code: code.join("") })),
          ...unmerged.map(([path, kind]) => ({ path, code: conflictCode[kind] })),
        ]
          .sort((a, b) => (a.path < b.path ? -1 : 1))
          .map(({ path, code }) => `${code} ${show(path)}`),
        ...untracked.map((path) => `?? ${show(path)}`),
      ];
    }

    const born = !!this.headHash();
    const out = [this.branch === null ? `HEAD detached at ${this.detachedAt.slice(0, 7)}` : `On branch ${this.branch}`];
    if (!born) out.push("", "No commits yet", "");
    if (this.merging) {
      if (unmerged.length)
        out.push(
          "You have unmerged paths.",
          '  (fix conflicts and run "git commit")',
          '  (use "git merge --abort" to abort the merge)',
          "",
        );
      else
        out.push("All conflicts fixed but you are still merging.", '  (use "git commit" to conclude merge)', "");
    }
    const describe = (change: FileChange) =>
      `\t${!change.before ? "new file:   " : !change.after ? "deleted:    " : "modified:   "}${show(change.path)}`;
    if (staged.length) {
      out.push("Changes to be committed:");
      if (!this.merging)
        out.push(
          born ? '  (use "git restore --staged <file>..." to unstage)' : '  (use "git rm --cached <file>..." to unstage)',
        );
      out.push(...staged.map(describe), "");
    }
    if (unmerged.length) {
      const deletion = unmerged.some(([, kind]) => kind.startsWith("deleted"));
      out.push("Unmerged paths:");
      out.push(`  (use "git add${deletion ? "/rm" : ""} <file>..."${deletion ? " as appropriate" : ""} to mark resolution)`);
      out.push(...unmerged.map(([path, kind]) => `\t${`${kind}:`.padEnd(17)}${show(path)}`), "");
    }
    if (unstaged.length) {
      const deletion = unstaged.some((change) => !change.after);
      out.push(
        "Changes not staged for commit:",
        `  (use "git add${deletion ? "/rm" : ""} <file>..." to update what will be committed)`,
        '  (use "git restore <file>..." to discard changes in working directory)',
        ...unstaged.map(describe),
        "",
      );
    }
    if (untracked.length)
      out.push(
        "Untracked files:",
        '  (use "git add <file>..." to include in what will be committed)',
        ...untracked.map((path) => `\t${show(path)}`),
        "",
      );
    if (staged.length || (this.merging && !unmerged.length && !unstaged.length)) {
      while (out[out.length - 1] === "") out.pop();
      return out;
    }
    if (unstaged.length || unmerged.length)
      out.push('no changes added to commit (use "git add" and/or "git commit -a")');
    else if (untracked.length)
      out.push('nothing added to commit but untracked files present (use "git add" to track)');
    else
      out.push(
        born
          ? "nothing to commit, working tree clean"
          : 'nothing to commit (create/copy files and use "git add" to track)',
      );
    return out;
  }

  // ---- staging -----------------------------------------------------------

  private stagePath(path: string, work: Tree): void {
    const blob = work.get(path);
    if (blob) this.index.set(path, blob);
    else this.index.delete(path);
    this.conflicts.delete(path);
  }

  private add(args: string[], ctx: GitContext): string[] {
    const everything = args.some((arg) => arg === "-A" || arg === "--all");
    const force = args.some((arg) => arg === "-f" || arg === "--force");
    const unknown = args.find((arg) => /^-./.test(arg) && !["-A", "--all", "-f", "--force", "--"].includes(arg));
    if (unknown) return this.unknownOption("add", unknown);
    const specs = args.filter((arg) => !/^-./.test(arg));
    if (!specs.length && !everything)
      return ["Nothing specified, nothing added.", "hint: Maybe you wanted to say 'git add .'?"];

    const work = this.readWorktree();
    const visible = [...this.index.keys(), ...this.conflicts.keys(), ...this.untracked(work)];
    if (everything && !specs.length) {
      for (const path of new Set(visible)) this.stagePath(path, work);
      return [];
    }
    const hidden = specs.filter((spec) => {
      const path = this.toRepoPath(spec, ctx);
      return path && work.has(path) && !this.index.has(path) && this.ignoredBy(path);
    });
    if (hidden.length && !force)
      return [
        "The following paths are ignored by one of your .gitignore files:",
        ...hidden,
        "hint: Use -f if you really want to add them.",
      ];
    const { paths, missing } = this.select(specs, force ? [...visible, ...work.keys()] : visible, ctx);
    if (missing) return [`fatal: pathspec '${missing}' did not match any files`];
    for (const path of paths) this.stagePath(path, work);
    return [];
  }

  private remove(args: string[], ctx: GitContext): string[] {
    const cached = args.includes("--cached");
    const recursive = args.includes("-r");
    const unknown = args.find((arg) => /^-./.test(arg) && !["--cached", "-r", "--"].includes(arg));
    if (unknown) return this.unknownOption("rm", unknown);
    const specs = args.filter((arg) => !/^-./.test(arg));
    if (!specs.length) return ["fatal: No pathspec was given. Which files should I remove?"];
    const { paths, missing } = this.select(specs, [...this.index.keys(), ...this.conflicts.keys()], ctx);
    if (missing) return [`fatal: pathspec '${missing}' did not match any files`];
    const folder = specs.find((spec) => !paths.includes(this.toRepoPath(spec, ctx) ?? ""));
    if (folder && !recursive) return [`fatal: not removing '${folder}' recursively without -r`];
    if (!cached) {
      const work = this.readWorktree();
      const head = this.headTree();
      const edited = paths.filter((path) => work.has(path) && !sameBlob(work.get(path), this.index.get(path)));
      const staged = paths.filter((path) => !sameBlob(this.index.get(path), head.get(path)));
      const blocked = edited.length ? edited : staged;
      if (blocked.length)
        return [
          `error: the following ${blocked.length > 1 ? "files have" : "file has"} ${edited.length ? "local modifications" : "changes staged in the index"}:`,
          ...blocked.map((path) => `    ${path}`),
          "(use --cached to keep the file, or -f to force removal)",
        ];
    }
    for (const path of paths) {
      this.index.delete(path);
      this.conflicts.delete(path);
      if (!cached) this.writeFile(path);
    }
    return paths.map((path) => `rm '${path}'`);
  }

  private restore(args: string[], ctx: GitContext): string[] {
    let staged = false;
    let worktree = false;
    let source: string | null = null;
    const specs: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "--staged" || arg === "-S") staged = true;
      else if (arg === "--worktree" || arg === "-W") worktree = true;
      else if (arg.startsWith("--source=")) source = arg.slice(9);
      else if (arg === "-s" || arg === "--source") source = args[++i] ?? "";
      else if (arg === "--") continue;
      else if (arg.startsWith("-")) return this.unknownOption("restore", arg);
      else specs.push(arg);
    }
    if (!specs.length) return ["fatal: you must specify path(s) to restore"];
    let from = staged ? this.headTree() : this.index;
    if (source !== null) {
      const hash = this.resolveRevision(source);
      if (!hash) return [`fatal: could not resolve ${source}`];
      from = this.commits.get(hash)!.tree;
    }
    const { paths, missing } = this.select(specs, [...from.keys(), ...this.index.keys()], ctx);
    if (missing || !paths.length)
      return [`error: pathspec '${missing ?? specs[0]}' did not match any file(s) known to git`];
    const stuck = !staged && source === null ? paths.find((path) => this.conflicts.has(path)) : undefined;
    if (stuck) return [`error: path '${stuck}' is unmerged`];
    for (const path of paths) {
      const blob = from.get(path);
      if (staged) {
        if (blob) this.index.set(path, blob);
        else this.index.delete(path);
      }
      if (!staged || worktree) this.writeFile(path, blob);
    }
    return [];
  }

  // ---- history -----------------------------------------------------------

  private createCommit(tree: Tree, parents: string[], message: string, ctx: GitContext, authorTime?: number): Commit {
    const now = ctx.now();
    // One second apart at minimum, so history order is never ambiguous.
    this.lastTime = Math.max(Math.floor(now.getTime() / 1000), this.lastTime + 1);
    const offset = -now.getTimezoneOffset();
    const pad = (value: number) => String(value).padStart(2, "0");
    const zone = `${offset < 0 ? "-" : "+"}${pad(Math.floor(Math.abs(offset) / 60))}${pad(Math.abs(offset) % 60)}`;
    const name = ctx.config.get("user.name") ?? ctx.user;
    const email = ctx.config.get("user.email") ?? `${ctx.user}@synapsis.school`;
    const author = `${name} <${email}>`;
    const written = authorTime ?? this.lastTime;
    const body = [
      `tree ${treeHash(tree)}`,
      ...parents.map((parent) => `parent ${parent}`),
      `author ${author} ${written} ${zone}`,
      `committer ${author} ${this.lastTime} ${zone}`,
      "",
      `${message}\n`,
    ].join("\n");
    const hash = objectHash("commit", encoder.encode(body));
    const commit = { hash, tree: new Map(tree), parents, author, authorTime: written, time: this.lastTime, zone, message };
    this.commits.set(hash, commit);
    return commit;
  }

  private commitLine(commit: Commit): string {
    const where = this.branch ?? "detached HEAD";
    return `[${where}${commit.parents.length ? "" : " (root-commit)"} ${commit.hash.slice(0, 7)}] ${commit.message.split("\n")[0]}`;
  }

  private commit(args: string[], ctx: GitContext): string[] {
    const messages: string[] = [];
    let all = false;
    let amend = false;
    let noEdit = false;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "-m" || arg === "-am" || arg === "--message") {
        if (arg === "-am") all = true;
        if (args[i + 1] === undefined) return ["error: switch `m' requires a value"];
        messages.push(args[++i]);
      } else if (arg === "-a" || arg === "--all") all = true;
      else if (arg === "--amend") amend = true;
      else if (arg === "--no-edit") noEdit = true;
      else if (arg.startsWith("-")) return this.unknownOption("commit", arg);
      else return ["git commit: committing by path is not supported here — use 'git add' first."];
    }
    if (all) {
      const work = this.readWorktree();
      for (const path of new Set([...this.index.keys(), ...this.conflicts.keys()])) this.stagePath(path, work);
    }
    if (this.conflicts.size)
      return [
        ...[...this.conflicts.keys()].sort().map((path) => `U\t${path}`),
        "error: Committing is not possible because you have unmerged files.",
        "hint: Fix them up in the work tree, and then use 'git add/rm <file>'",
        "hint: as appropriate to mark resolution and make a commit.",
        "fatal: Exiting because of an unresolved conflict.",
      ];
    const previous = this.commits.get(this.headHash());
    if (amend && !previous) return ["fatal: You have nothing to amend."];
    if (amend && this.merging) return ["fatal: You are in the middle of a merge -- cannot amend."];
    const before = amend ? (this.commits.get(previous!.parents[0])?.tree ?? new Map()) : this.headTree();
    const changes = changesBetween(before, this.index);
    if (!changes.length && !this.merging && !amend)
      return this.status([], ctx).map((line) => (line === "No commits yet" ? "Initial commit" : line));
    let message = messages.join("\n\n").trim();
    if (!messages.length) {
      if (noEdit && amend) message = previous!.message;
      else if (noEdit && this.merging) message = this.merging.message;
      else
        return [
          "This sandbox has no commit-message editor.",
          `Give the message on the command line: git commit -m "what changed"`,
        ];
    }
    if (!message) return ["Aborting commit due to empty commit message."];
    const parents = amend
      ? previous!.parents
      : [this.headHash(), ...(this.merging ? [this.merging.head] : [])].filter(Boolean);
    const commit = this.createCommit(this.index, parents, message, ctx, amend ? previous!.authorTime : undefined);
    this.moveHead(commit.hash);
    const merged = !!this.merging;
    this.merging = null;
    return [
      this.commitLine(commit),
      ...(amend ? [` Date: ${this.formatDate(commit)}`] : []),
      ...(merged || !changes.length ? [] : summary(changes)),
    ];
  }

  private formatDate(commit: Commit): string {
    const minutes = Number(commit.zone.slice(1, 3)) * 60 + Number(commit.zone.slice(3));
    const shifted = new Date((commit.authorTime + (commit.zone[0] === "-" ? -60 : 60) * minutes) * 1000);
    const [weekday, day, month, year, clock] = shifted.toUTCString().replace(",", "").split(" ");
    return `${weekday} ${month} ${Number(day)} ${clock} ${year} ${commit.zone}`;
  }

  private decoration(hash: string): string {
    const names: string[] = [];
    if (hash === this.headHash()) names.push(this.branch === null ? "HEAD" : `HEAD -> ${this.branch}`);
    for (const name of [...this.branches.keys()].sort().reverse())
      if (this.branches.get(name) === hash && name !== this.branch) names.push(name);
    return names.length ? ` (${names.join(", ")})` : "";
  }

  private commitHeader(commit: Commit): string[] {
    return [
      `commit ${commit.hash}${this.decoration(commit.hash)}`,
      ...(commit.parents.length > 1
        ? [`Merge: ${commit.parents.map((parent) => parent.slice(0, 7)).join(" ")}`]
        : []),
      `Author: ${commit.author}`,
      `Date:   ${this.formatDate(commit)}`,
      "",
      ...commit.message.split("\n").map((line) => `    ${line}`),
    ];
  }

  private ancestors(hash: string): Set<string> {
    const seen = new Set<string>();
    const queue = [hash];
    while (queue.length) {
      const next = queue.pop()!;
      if (!next || seen.has(next)) continue;
      seen.add(next);
      queue.push(...(this.commits.get(next)?.parents ?? []));
    }
    return seen;
  }

  private log(args: string[]): string[] {
    let oneline = false;
    let all = false;
    let limit = Infinity;
    const starts: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "--oneline") oneline = true;
      else if (arg === "--all") all = true;
      else if (arg === "-n") limit = Number(args[++i]);
      else if (/^-n?\d+$/.test(arg)) limit = Number(arg.replace(/^-n?/, ""));
      else if (arg.startsWith("-")) return this.unknownOption("log", arg);
      else starts.push(arg);
    }
    if (Number.isNaN(limit)) return ["fatal: -n: not an integer"];
    if (!this.headHash() && !starts.length && !all)
      return [`fatal: your current branch '${this.branch}' does not have any commits yet`];
    const included = new Set<string>();
    const excluded = new Set<string>();
    if (all) for (const tip of [...this.branches.values(), this.headHash()]) for (const hash of this.ancestors(tip)) included.add(hash);
    for (const name of starts.length || all ? starts : ["HEAD"]) {
      const [left, right] = name.includes("..") ? name.split("..") : [null, name];
      const tip = this.resolveRevision(right || "HEAD");
      const floor = left === null ? "" : this.resolveRevision(left || "HEAD");
      if (!tip || floor === null)
        return [
          `fatal: ambiguous argument '${name}': unknown revision or path not in the working tree.`,
          "Use '--' to separate paths from revisions, like this:",
          "'git <command> [<revision>...] -- [<file>...]'",
        ];
      for (const hash of this.ancestors(tip)) included.add(hash);
      if (floor) for (const hash of this.ancestors(floor)) excluded.add(hash);
    }
    const commits = [...included]
      .filter((hash) => !excluded.has(hash))
      .map((hash) => this.commits.get(hash)!)
      .sort((a, b) => b.time - a.time)
      .slice(0, limit);
    if (oneline)
      return commits.map((commit) => `${commit.hash.slice(0, 7)}${this.decoration(commit.hash)} ${commit.message.split("\n")[0]}`);
    return commits.flatMap((commit, i) => [...(i ? [""] : []), ...this.commitHeader(commit)]);
  }

  private show(args: string[]): string[] {
    const option = args.find((arg) => arg.startsWith("-"));
    if (option) return this.unknownOption("show", option);
    const name = args[0] ?? "HEAD";
    if (name.includes(":")) {
      const [revision, path] = name.split(":");
      const hash = this.resolveRevision(revision || "HEAD");
      const blob = hash ? this.commits.get(hash)!.tree.get(path) : undefined;
      return blob ? toLines(blob) : [`fatal: path '${path}' does not exist in '${revision || "HEAD"}'`];
    }
    const hash = this.resolveRevision(name);
    if (!hash)
      return this.headHash()
        ? [`fatal: ambiguous argument '${name}': unknown revision or path not in the working tree.`]
        : [`fatal: your current branch '${this.branch}' does not have any commits yet`];
    const commit = this.commits.get(hash)!;
    if (commit.parents.length > 1) return this.commitHeader(commit);
    const before = this.commits.get(commit.parents[0])?.tree ?? new Map();
    const changes = patch(changesBetween(before, commit.tree));
    return [...this.commitHeader(commit), ...(changes.length ? ["", ...changes] : [])];
  }

  private diff(args: string[], ctx: GitContext): string[] {
    let staged = false;
    let statOnly = false;
    let namesOnly = false;
    const revisions: string[] = [];
    const specs: string[] = [];
    let pathsOnly = false;
    for (const arg of args) {
      if (pathsOnly) specs.push(arg);
      else if (arg === "--") pathsOnly = true;
      else if (arg === "--staged" || arg === "--cached") staged = true;
      else if (arg === "--stat") statOnly = true;
      else if (arg === "--name-only") namesOnly = true;
      else if (arg.startsWith("-")) return this.unknownOption("diff", arg);
      else if (/^[^.].*\.\.[^.]/.test(arg)) revisions.push(...arg.split(".."));
      else if (this.resolveRevision(arg)) revisions.push(arg);
      else specs.push(arg);
    }
    const trees: Tree[] = [];
    for (const name of revisions) {
      const hash = this.resolveRevision(name);
      if (!hash) return [`fatal: ambiguous argument '${name}': unknown revision or path not in the working tree.`];
      trees.push(this.commits.get(hash)!.tree);
    }
    const work = this.readWorktree();
    const tracked: Tree = new Map([...work].filter(([path]) => this.index.has(path)));
    let before = trees[0] ?? (staged ? this.headTree() : this.index);
    let after = trees[1] ?? (staged ? this.index : tracked);
    const notes: string[] = [];
    if (this.conflicts.size && trees.length < 2) {
      before = new Map([...before].filter(([path]) => !this.conflicts.has(path)));
      after = new Map([...after].filter(([path]) => !this.conflicts.has(path)));
      for (const path of [...this.conflicts.keys()].sort()) notes.push(`* Unmerged path ${path}`);
    }
    let changes = changesBetween(before, after);
    if (specs.length) {
      const known = [...before.keys(), ...after.keys(), ...work.keys(), ...this.conflicts.keys()];
      const { paths, missing } = this.select(specs, known, ctx);
      if (missing)
        return [
          `fatal: ambiguous argument '${missing}': unknown revision or path not in the working tree.`,
          "Use '--' to separate paths from revisions, like this:",
          "'git <command> [<revision>...] -- [<file>...]'",
        ];
      changes = changes.filter((change) => paths.includes(change.path));
    }
    if (namesOnly) return changes.map((change) => change.path);
    if (statOnly) return changes.length ? stat(changes).slice(0, changes.length + 1) : [];
    return [...notes, ...patch(changes)];
  }

  // ---- branches ----------------------------------------------------------

  private branchCommand(args: string[], ctx: GitContext): string[] {
    const option = args.find((arg) => arg.startsWith("-"));
    const names = args.filter((arg) => !arg.startsWith("-"));
    if (option === "--show-current") return this.branch === null ? [] : [this.branch];
    if (option === "-d" || option === "-D" || option === "--delete") {
      if (!names.length) return ["fatal: branch name required"];
      return names.map((name) => {
        const hash = this.branches.get(name);
        if (!hash) return [`error: branch '${name}' not found`];
        if (name === this.branch) return [`error: Cannot delete branch '${name}' checked out at '${ctx.rootPath}'`];
        if (option !== "-D" && !this.ancestors(this.headHash()).has(hash))
          return [
            `error: The branch '${name}' is not fully merged.`,
            `If you are sure you want to delete it, run 'git branch -D ${name}'.`,
          ];
        this.branches.delete(name);
        return [`Deleted branch ${name} (was ${hash.slice(0, 7)}).`];
      }).flat();
    }
    if (option === "-m" || option === "-M") {
      const to = names[names.length - 1];
      const from = names.length > 1 ? names[0] : this.branch;
      if (!to || from === null) return ["fatal: branch name required"];
      const problem = this.checkBranchName(to);
      if (problem) return [problem];
      const hash = this.branches.get(from);
      if (hash) {
        this.branches.delete(from);
        this.branches.set(to, hash);
      } else if (from !== this.branch) return [`fatal: no branch named '${from}'`];
      if (from === this.branch) this.branch = to;
      return [];
    }
    if (option && !["--list", "-l", "-v"].includes(option)) return this.unknownOption("branch", option);
    if (names.length && !option) {
      const problem = this.checkBranchName(names[0]);
      if (problem) return [problem];
      const hash = this.resolveRevision(names[1] ?? "HEAD");
      if (!hash) return [`fatal: not a valid object name: '${names[1] ?? this.branch ?? "HEAD"}'`];
      this.branches.set(names[0], hash);
      return [];
    }
    const listed = [...this.branches.keys()].sort();
    const width = Math.max(0, ...listed.map((name) => name.length));
    return [
      ...(this.branch === null ? [`* (HEAD detached at ${this.detachedAt.slice(0, 7)})`] : []),
      ...listed.map((name) => {
        const mark = name === this.branch ? "* " : "  ";
        if (option !== "-v") return mark + name;
        const hash = this.branches.get(name)!;
        return `${mark}${name.padEnd(width)} ${hash.slice(0, 7)} ${this.commits.get(hash)!.message.split("\n")[0]}`;
      }),
    ];
  }

  private checkBranchName(name: string): string | null {
    if (!/^[A-Za-z0-9_][A-Za-z0-9_./-]*$/.test(name) || /\.\.|\/\/|\/$|\.$|\.lock$/.test(name) || name === "HEAD")
      return `fatal: '${name}' is not a valid branch name`;
    return this.branches.has(name) ? `fatal: a branch named '${name}' already exists` : null;
  }

  /**
   * Replace HEAD's snapshot with `target` in the index and working tree, keeping
   * unrelated local edits. Returns the refusal message when an edit would be lost.
   */
  private applyTree(target: Tree, action: "checkout" | "merge"): string[] | null {
    const head = this.headTree();
    const work = this.readWorktree();
    const changes = changesBetween(head, target);
    const edited: string[] = [];
    const untracked: string[] = [];
    for (const { path, after } of changes) {
      const staged = this.index.get(path);
      const file = work.get(path);
      if (!staged && !head.has(path)) {
        if (file) untracked.push(path);
      } else if (sameBlob(staged, after) && (!file || sameBlob(file, after) || sameBlob(file, staged))) continue;
      else if (!sameBlob(staged, head.get(path)) || (file && !sameBlob(file, staged))) edited.push(path);
    }
    const goal = action === "checkout" ? "switch branches" : "merge";
    const refusal: string[] = [];
    if (edited.length)
      refusal.push(
        `error: Your local changes to the following files would be overwritten by ${action}:`,
        ...edited.map((path) => `\t${path}`),
        `Please commit your changes or stash them before you ${goal}.`,
      );
    if (untracked.length)
      refusal.push(
        `error: The following untracked working tree files would be overwritten by ${action}:`,
        ...untracked.map((path) => `\t${path}`),
        `Please move or remove them before you ${goal}.`,
      );
    if (refusal.length) return [...refusal, "Aborting"];
    for (const { path, after } of changes) {
      if (after) this.index.set(path, after);
      else this.index.delete(path);
      this.writeFile(path, after);
    }
    return null;
  }

  private switchTo(command: "switch" | "checkout", args: string[], ctx: GitContext): string[] {
    const divider = args.indexOf("--");
    if (command === "checkout" && divider >= 0) {
      const source = args.slice(0, divider)[0];
      const specs = args.slice(divider + 1);
      return this.restore(source ? [`--source=${source}`, "--staged", "--worktree", ...specs] : specs, ctx);
    }
    const creating = args.find((arg) => (command === "switch" ? ["-c", "--create"] : ["-b"]).includes(arg));
    const detach = args.includes("--detach");
    const unknown = args.find((arg) => /^-./.test(arg) && arg !== creating && arg !== "--detach");
    if (unknown) return this.unknownOption(command, unknown);
    const names = args.filter((arg) => !/^-./.test(arg));
    if (!names.length) return [command === "switch" ? "fatal: missing branch or commit argument" : "fatal: branch name required"];
    if (this.merging)
      return command === "switch"
        ? ["fatal: cannot switch branch while merging", 'Consider "git merge --quit" or "git worktree add".']
        : [
            ...[...this.conflicts.keys()].sort().map((path) => `${path}: needs merge`),
            "error: you need to resolve your current index first",
          ];

    if (creating) {
      const problem = this.checkBranchName(names[0]);
      if (problem) return [problem];
      if (names[1]) {
        const start = this.resolveRevision(names[1]);
        if (!start) return [`fatal: invalid reference: ${names[1]}`];
        const refusal = this.applyTree(this.commits.get(start)!.tree, "checkout");
        if (refusal) return refusal;
        this.branches.set(names[0], start);
      } else if (this.headHash()) this.branches.set(names[0], this.headHash());
      this.branch = names[0];
      return [`Switched to a new branch '${names[0]}'`];
    }

    const target = names[0];
    const toBranch = this.branches.has(target) && !detach;
    const hash = this.resolveRevision(target);
    if (!hash) {
      if (command === "switch") return [`fatal: invalid reference: ${target}`];
      const { missing } = this.select(names, this.index.keys(), ctx);
      if (missing) return [`error: pathspec '${missing}' did not match any file(s) known to git`];
      return this.restore(names, ctx);
    }
    if (command === "switch" && !toBranch && !detach)
      return [
        `fatal: a branch is expected, got commit '${target}'`,
        "hint: If you want to detach HEAD at the commit, try again with the --detach option.",
      ];
    const current = this.branch;
    const refusal = this.applyTree(this.commits.get(hash)!.tree, "checkout");
    if (refusal) return refusal;
    const left = this.branch === null && this.detachedAt !== hash ? this.commits.get(this.detachedAt)! : null;
    this.branch = toBranch ? target : null;
    this.detachedAt = toBranch ? "" : hash;
    const headTree = this.headTree();
    const work = this.readWorktree();
    const already = toBranch && target === current;
    const carried = changesBetween(headTree, new Map([...work].filter(([path]) => this.index.has(path)))).map(
      (change) => `${!change.before ? "A" : !change.after ? "D" : "M"}\t${change.path}`,
    );
    if (left)
      carried.push(`Previous HEAD position was ${left.hash.slice(0, 7)} ${left.message.split("\n")[0]}`);
    if (toBranch) return [...carried, already ? `Already on '${target}'` : `Switched to branch '${target}'`];
    const at = `HEAD is now at ${hash.slice(0, 7)} ${this.commits.get(hash)!.message.split("\n")[0]}`;
    if (command === "switch") return [...carried, at];
    return [
      ...carried,
      `Note: switching to '${target}'.`,
      "",
      "You are in 'detached HEAD' state. You can look around, make experimental",
      "changes and commit them, and you can discard any commits you make in this",
      "state without impacting any branches by switching back to a branch.",
      "",
      at,
    ];
  }

  private mergeBase(a: string, b: string): string {
    const shared = this.ancestors(a);
    const common = [...this.ancestors(b)].filter((hash) => shared.has(hash));
    // The best base is a common ancestor that no other common ancestor descends from.
    return (
      common.find((hash) => !common.some((other) => other !== hash && this.ancestors(other).has(hash))) ?? ""
    );
  }

  /** Three-way merge of whole snapshots. */
  private mergeTrees(base: Tree, ours: Tree, theirs: Tree, labels: [string, string]) {
    const tree: Tree = new Map();
    const notes: string[] = [];
    const conflicts = new Map<string, string>();
    for (const path of [...new Set([...base.keys(), ...ours.keys(), ...theirs.keys()])].sort()) {
      const b = base.get(path);
      const o = ours.get(path);
      const t = theirs.get(path);
      if (sameBlob(o, t) || sameBlob(b, t)) {
        if (o) tree.set(path, o);
      } else if (sameBlob(b, o)) {
        if (t) tree.set(path, t);
      } else if (o && t) {
        const merged = mergeLines(toLines(b), toLines(o), toLines(t), labels);
        const exec = b && o.exec === b.exec ? t.exec : o.exec;
        tree.set(path, { content: merged.lines.join("\n"), exec });
        notes.push(`Auto-merging ${path}`);
        if (merged.conflict) {
          notes.push(`CONFLICT (${b ? "content" : "add/add"}): Merge conflict in ${path}`);
          conflicts.set(path, b ? "both modified" : "both added");
        }
      } else {
        const [gone, kept] = o ? [labels[1], labels[0]] : [labels[0], labels[1]];
        tree.set(path, (o ?? t)!);
        notes.push(
          `CONFLICT (modify/delete): ${path} deleted in ${gone} and modified in ${kept}.  Version ${kept} of ${path} left in tree.`,
        );
        conflicts.set(path, o ? "deleted by them" : "deleted by us");
      }
    }
    return { tree, notes, conflicts };
  }

  private merge(args: string[], ctx: GitContext): string[] {
    if (args.includes("--abort")) {
      if (!this.merging) return ["fatal: There is no merge to abort (MERGE_HEAD missing)."];
      this.hardReset(this.headTree());
      return [];
    }
    let noFastForward = false;
    let message = "";
    const names: string[] = [];
    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--no-ff") noFastForward = true;
      else if (args[i] === "-m") message = args[++i] ?? "";
      else if (args[i] === "--no-edit") continue;
      else if (args[i].startsWith("-")) return this.unknownOption("merge", args[i]);
      else names.push(args[i]);
    }
    if (this.merging)
      return this.conflicts.size
        ? [
            "error: Merging is not possible because you have unmerged files.",
            "hint: Fix them up in the work tree, and then use 'git add/rm <file>'",
            "hint: as appropriate to mark resolution and make a commit.",
            "fatal: Exiting because of an unresolved conflict.",
          ]
        : ["fatal: You have not concluded your merge (MERGE_HEAD exists).", "Please, commit your changes before you merge."];
    if (names.length !== 1) return ["git merge: name exactly one branch to merge."];
    const name = names[0];
    const theirs = this.resolveRevision(name);
    if (!theirs) return [`merge: ${name} - not something we can merge`];
    const ours = this.headHash();
    if (!ours) return ["git merge: make a first commit on this branch before merging."];
    const base = this.mergeBase(ours, theirs);
    if (!base) return ["fatal: refusing to merge unrelated histories"];
    if (base === theirs) return ["Already up to date."];
    const before = this.headTree();
    const theirTree = this.commits.get(theirs)!.tree;
    if (base === ours && !noFastForward) {
      const refusal = this.applyTree(theirTree, "merge");
      const heading = `Updating ${ours.slice(0, 7)}..${theirs.slice(0, 7)}`;
      if (refusal) return [heading, ...refusal];
      this.moveHead(theirs);
      return [heading, "Fast-forward", ...stat(changesBetween(before, theirTree))];
    }
    const stagedPaths = changesBetween(before, this.index).map((change) => `  ${change.path}`);
    if (stagedPaths.length)
      return ["error: Your local changes to the following files would be overwritten by merge:", ...stagedPaths];
    const merged = this.mergeTrees(this.commits.get(base)!.tree, before, theirTree, ["HEAD", name]);
    const refusal = this.applyTree(merged.tree, "merge");
    if (refusal) return refusal;
    const target = this.branch && this.branch !== "main" && this.branch !== "master" ? ` into ${this.branch}` : "";
    const summaryLine = message || `Merge ${this.branches.has(name) ? "branch" : "commit"} '${name}'${target}`;
    if (merged.conflicts.size) {
      for (const path of merged.conflicts.keys()) {
        const mine = before.get(path);
        if (mine) this.index.set(path, mine);
        else this.index.delete(path);
      }
      this.conflicts = merged.conflicts;
      this.merging = { head: theirs, message: summaryLine };
      return [...merged.notes, "Automatic merge failed; fix conflicts and then commit the result."];
    }
    const commit = this.createCommit(merged.tree, [ours, theirs], summaryLine, ctx);
    this.moveHead(commit.hash);
    return [...merged.notes, "Merge made by the 'ort' strategy.", ...stat(changesBetween(before, merged.tree))];
  }

  // ---- undo --------------------------------------------------------------

  /** Force the index and every tracked file to match `target`. */
  private hardReset(target: Tree): void {
    for (const path of new Set([...this.index.keys(), ...this.conflicts.keys(), ...this.headTree().keys()]))
      if (!target.has(path)) this.writeFile(path);
    for (const [path, blob] of target) this.writeFile(path, blob);
    this.index = new Map(target);
    this.conflicts.clear();
    this.merging = null;
  }

  private reset(args: string[], ctx: GitContext): string[] {
    const modes = ["--soft", "--mixed", "--hard"];
    const unknown = args.find((arg) => /^-./.test(arg) && !modes.includes(arg) && arg !== "--");
    if (unknown) return this.unknownOption("reset", unknown);
    const mode = args.find((arg) => modes.includes(arg)) ?? "--mixed";
    const names = args.filter((arg) => !/^-./.test(arg));
    const hash = names.length ? this.resolveRevision(names[0]) : this.headHash();
    const unstaged = () => {
      const work = this.readWorktree();
      const lines = changesBetween(this.index, work)
        .filter((change) => this.index.has(change.path))
        .map((change) => `${change.after ? "M" : "D"}\t${change.path}`);
      return lines.length ? ["Unstaged changes after reset:", ...lines] : [];
    };
    if (names.length && !hash) {
      const head = this.headTree();
      const { paths, missing } = this.select(names, [...this.index.keys(), ...head.keys()], ctx);
      if (missing)
        return [
          `fatal: ambiguous argument '${missing}': unknown revision or path not in the working tree.`,
          "Use '--' to separate paths from revisions, like this:",
          "'git <command> [<revision>...] -- [<file>...]'",
        ];
      for (const path of paths) {
        const blob = head.get(path);
        if (blob) this.index.set(path, blob);
        else this.index.delete(path);
      }
      return unstaged();
    }
    if (names.length > 1) return ["git reset: give either a commit or file paths, not both."];
    if (!hash) {
      if (mode !== "--soft") this.index.clear();
      return [];
    }
    if (mode === "--soft") {
      if (this.merging) return ["fatal: Cannot do a soft reset in the middle of a merge."];
      this.moveHead(hash);
      return [];
    }
    const target = this.commits.get(hash)!;
    if (mode === "--hard") {
      this.hardReset(target.tree);
      this.moveHead(hash);
      return [`HEAD is now at ${hash.slice(0, 7)} ${target.message.split("\n")[0]}`];
    }
    this.moveHead(hash);
    this.index = new Map(target.tree);
    this.conflicts.clear();
    this.merging = null;
    return unstaged();
  }

  private revert(args: string[], ctx: GitContext): string[] {
    const unknown = args.find((arg) => arg.startsWith("-") && arg !== "--no-edit");
    if (unknown) return this.unknownOption("revert", unknown);
    const name = args.find((arg) => !arg.startsWith("-"));
    if (!name) return ["usage: git revert [--no-edit] <commit>"];
    const hash = this.resolveRevision(name);
    if (!hash) return [`fatal: bad revision '${name}'`];
    const commit = this.commits.get(hash)!;
    const subject = commit.message.split("\n")[0];
    if (commit.parents.length > 1)
      return [`error: commit ${hash} is a merge but no -m option was given.`, "fatal: revert failed"];
    const head = this.headTree();
    const parentTree: Tree = this.commits.get(commit.parents[0])?.tree ?? new Map();
    const merged = this.mergeTrees(commit.tree, head, parentTree, ["HEAD", `parent of ${hash.slice(0, 7)} (${subject})`]);
    if (merged.conflicts.size)
      return [
        ...merged.notes,
        `error: could not revert ${hash.slice(0, 7)}... ${subject}`,
        "Later commits changed the same lines. This sandbox left your files as they were.",
      ];
    if (changesBetween(head, this.index).length || this.applyTree(merged.tree, "merge"))
      return [
        "error: your local changes would be overwritten by revert.",
        "hint: commit your changes or stash them to proceed.",
        "fatal: revert failed",
      ];
    const changes = changesBetween(head, merged.tree);
    if (!changes.length) return this.status([], ctx);
    const created = this.createCommit(
      merged.tree,
      [this.headHash()],
      `Revert "${subject}"\n\nThis reverts commit ${hash}.`,
      ctx,
    );
    this.moveHead(created.hash);
    return [...merged.notes, this.commitLine(created), ` Date: ${this.formatDate(created)}`, ...summary(changes)];
  }

  private stash(args: string[], ctx: GitContext): string[] {
    const action = args[0] ?? "push";
    if (action === "list")
      return this.stashes.map((entry, i) => `stash@{${i}}: ${entry.commit.message}`);
    if (args.length > 1 || !["push", "pop"].includes(action))
      return this.unknownOption("stash", args.length > 1 ? args[1] : action);
    const head = this.commits.get(this.headHash());
    if (!head) return ["fatal: You do not have the initial commit yet"];
    if (this.conflicts.size) return ["error: could not write index"];
    if (action === "push") {
      const work = this.readWorktree();
      const tracked: Tree = new Map([...work].filter(([path]) => this.index.has(path)));
      if (!changesBetween(head.tree, tracked).length && !changesBetween(head.tree, this.index).length)
        return ["No local changes to save"];
      const label = `${this.branch ?? "(no branch)"}: ${head.hash.slice(0, 7)} ${head.message.split("\n")[0]}`;
      const saved = this.createCommit(this.index, [head.hash], `index on ${label}`, ctx);
      const commit = this.createCommit(tracked, [head.hash, saved.hash], `WIP on ${label}`, ctx);
      this.stashes.unshift({ commit, index: new Map(this.index) });
      this.hardReset(head.tree);
      return [`Saved working directory and index state WIP on ${label}`];
    }
    const entry = this.stashes[0];
    if (!entry) return ["No stash entries found."];
    const base = this.commits.get(entry.commit.parents[0])!.tree;
    const merged = this.mergeTrees(base, head.tree, entry.commit.tree, ["Updated upstream", "Stashed changes"]);
    if (merged.conflicts.size)
      return [...merged.notes, "The stash conflicts with this branch, so the sandbox kept it and left your files alone."];
    const previousIndex = new Map(this.index);
    const refusal = this.applyTree(merged.tree, "merge");
    if (refusal) return [...refusal, "The stash entry is kept in case you need it again."];
    // Edits come back unstaged; only files HEAD has never seen stay added.
    this.index = previousIndex;
    for (const [path, blob] of merged.tree) if (!head.tree.has(path)) this.index.set(path, blob);
    this.stashes.shift();
    return [...merged.notes, ...this.status([], ctx), `Dropped refs/stash@{0} (${entry.commit.hash})`];
  }

  private checkIgnore(args: string[], ctx: GitContext): string[] {
    const verbose = args.includes("-v");
    return args
      .filter((arg) => !arg.startsWith("-"))
      .flatMap((arg) => {
        const path = this.toRepoPath(arg, ctx);
        const rule = path && !this.index.has(path) ? this.ignoredBy(path) : null;
        if (!rule) return [];
        return [verbose ? `.gitignore:${rule.line}:${rule.pattern}\t${arg}` : arg];
      });
  }
}
