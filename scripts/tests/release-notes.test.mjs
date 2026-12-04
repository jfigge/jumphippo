/*
 * Copyright 2026 Jason Figge
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// release-notes.test.mjs — website/releases.html, the release notes, is
// GENERATED from website/release-notes.json by scripts/build-release-notes.mjs
// (Rest Hippo's script, ported). These hold the notes to their shape, the
// committed page to the generator, and `make release`'s --add to what it may
// write. hippoherd.com reads the same JSON for Jump Hippo's "What's changed".

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  OUT,
  hasBody,
  readNotes,
  releaseEntry,
  renderReleasesPage,
  withRelease,
} from "../build-release-notes.mjs";

const semver = (v) => v.split(".").map(Number);
const newer = (a, b) => {
  const [x, y] = [semver(a), semver(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

test("the notes run newest first, every release with its lines, each one line", () => {
  const { repo, releases } = readNotes();
  assert.equal(repo, "jfigge/jumphippo");
  assert.ok(releases.length > 0);
  for (let i = 1; i < releases.length; i++) {
    assert.ok(newer(releases[i - 1].version, releases[i].version), `${releases[i - 1].version} before ${releases[i].version}`);
    assert.ok(releases[i - 1].date >= releases[i].date);
  }
  for (const r of releases) {
    assert.match(r.version, /^\d+\.\d+\.\d+$/);
    assert.match(r.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(r.commits.length > 0 || r.note, `${r.version} lists its commits (or says why it has none)`);
    for (const c of r.commits) {
      assert.match(c.hash, /^[0-9a-f]{7,40}$/, `${r.version}: ${c.hash}`);
      assert.ok(c.summary.length > 0 && !c.summary.includes("\n"));
    }
  }
  const hashes = releases.flatMap((r) => r.commits.map((c) => c.hash));
  assert.equal(hashes.length, new Set(hashes).size, "a commit listed twice");
});

test("the committed page is what the generator writes", () => {
  assert.equal(readFileSync(OUT, "utf8"), renderReleasesPage(readNotes()), "website/releases.html is stale — run `make release-notes`");
});

test("the page lists every release and every line", () => {
  const notes = readNotes();
  const page = renderReleasesPage(notes);
  for (const r of notes.releases) {
    assert.ok(page.includes(`id="v${r.version}"`), r.version);
    assert.ok(page.includes(`https://github.com/jfigge/jumphippo/releases/tag/v${r.version}`), r.version);
    for (const c of r.commits) assert.ok(page.includes(`/commit/${c.hash}"`), c.hash);
  }
});

test("--add's entry is the commits since the last tag, the version bump left out", () => {
  const entry = releaseEntry("0.11.0", "2026-12-04", ["295ac1e Added console support", "", "820a630 Release v0.10.0"]);
  assert.deepEqual(entry, { version: "0.11.0", date: "2026-12-04", commits: [{ hash: "295ac1e", summary: "Added console support" }] });
});

test("--add puts the new release first and never overwrites one", () => {
  const notes = { repo: "jfigge/jumphippo", releases: [{ version: "0.10.0", date: "2026-07-23", commits: [] }] };
  const next = withRelease(notes, { version: "0.11.0", date: "2026-12-04", commits: [] });
  assert.deepEqual(next.releases.map((r) => r.version), ["0.11.0", "0.10.0"]);
  assert.throws(() => withRelease(next, { version: "0.11.0", date: "x", commits: [] }), /already lists 0\.11\.0/);
  assert.throws(() => withRelease(next, { version: "v0.12", date: "x", commits: [] }), /x\.y\.z/);
});

test("hasBody: trailers alone leave a message single-line", () => {
  assert.equal(hasBody("Signed-off-by: A <a@b.c>\n"), false);
  assert.equal(hasBody("Removed SignPath\n"), true);
});
