#!/usr/bin/env node
/**
 * Verifies the boot splash cannot trap a visitor.
 *
 * web/index.html paints a full-screen overlay at z-index 9999 before Flutter
 * loads, and locks scrolling so the page cannot be dragged behind it. Both are
 * correct. What shipped to production was the undo:
 *
 *   html, body { overflow: hidden; }        // stylesheet
 *   document.body.style.overflow = '';      // the "reset"
 *
 * Clearing an INLINE style does not override a stylesheet rule — it falls back
 * to it. So the overlay faded out and the scroll lock stayed, and the live
 * site could not be scrolled on a phone at all. Desktop concealed it
 * completely, because Flutter's canvas scrolls itself and never consults the
 * body, which is why it survived every desktop check.
 *
 * The lock is now a class on <html>, removed rather than overridden. This
 * guard asserts the three properties that keep it safe, because none of them
 * are visible to `flutter analyze` — index.html is an asset, and assets have
 * no compiler.
 *
 *   node guards/verify_boot_overlay_releases.mjs
 */

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FILE = join(ROOT, "web", "index.html");
if (!existsSync(FILE)) {
  console.log(
    "SKIP: no web/index.html; this package has no Flutter web boot overlay.",
  );
  process.exit(0);
}

const src = readFileSync(FILE, "utf8");
const fail = [];

// 1. The lock must be scoped to the booting class, never unconditional.
const unconditional = /html,\s*body\s*\{[^}]*overflow:\s*hidden/i.test(src);
if (unconditional) {
  fail.push(
    "`html, body { overflow: hidden }` is unconditional. A visitor whose " +
      "first-frame event never fires can never scroll. Scope it to " +
      "html.dfc-booting.",
  );
}

// 2. Something must actually remove the class.
if (!/classList\.remove\(\s*['"]dfc-booting['"]\s*\)/.test(src)) {
  fail.push(
    "Nothing removes the dfc-booting class, so the scroll lock is permanent.",
  );
}

// 3. The unlock must not sit behind an early return.
//    Checked positionally: inside handOff, the class removal has to come
//    before the `if (!el) return`, or a missing overlay strands the visitor.
const handOff = /function handOff\(\)\s*\{([\s\S]*?)\n\s{6}\}/.exec(src);
if (!handOff) {
  fail.push("Could not find handOff() — this guard needs updating.");
} else {
  // Comments stripped before the positional check. Without this the guard
  // reads the prose explaining the bug as the bug — the comment above the
  // unlock quotes `if (!el) return;`, which matched earlier in the string
  // than the real statement and failed a file that was correct.
  const body = handOff[1].replace(/\/\/[^\n]*/g, "");
  const unlockAt = body.search(/classList\.remove\(\s*['"]dfc-booting['"]/);
  const returnAt = body.search(/if\s*\(\s*!el\s*\)\s*return/);
  if (unlockAt === -1) {
    fail.push("handOff() never removes the dfc-booting class.");
  } else if (returnAt !== -1 && returnAt < unlockAt) {
    fail.push(
      "handOff() returns early before unlocking scroll. If the boot element " +
        "is already gone the page stays locked forever.",
    );
  }
}

// 4. The safety net must exist — first-frame can fail to fire.
if (!/setTimeout\(\s*handOff\s*,\s*\d+\s*\)/.test(src)) {
  fail.push(
    "No timeout fallback calling handOff. If flutter-first-frame never " +
      "fires, the overlay is permanent.",
  );
}

if (fail.length) {
  console.error(`FAIL: ${FILE} can trap a visitor behind the boot screen.\n`);
  for (const f of fail) console.error(`  - ${f}`);
  process.exit(1);
}

console.log("OK: boot overlay releases scroll on every path.");
