#!/usr/bin/env node
/**
 * Fails the build if a content generator can write to production again.
 *
 * WHY THIS EXISTS
 *
 * SamuraiSwarmCoordinator generates fight content and writes it straight to
 * Firestore - posts, events and stories. It was booted from a
 * ChangeNotifierProvider in app_root.dart, so it ran on every single app start.
 *
 * On 2026-08-04 that had produced, live and public:
 *
 *   123 of the 125 documents in `posts`. Only two were written by a human.
 *       Among them: accounts posting as "BKFC - Bare Knuckle Fighting
 *       Championship", "Red Bull x DFC", "Eternal MMA" and "Hex Fight Series" -
 *       real companies - a fabricated nutritionist giving weight-cutting
 *       advice, a "Community Care Fund" claiming to have helped 47 fighters,
 *       and eight DFC social accounts that do not exist.
 *   31 of the 38 documents in `events`, ten of which carried broadcaster=DFC
 *       and a ticket price for ONE Championship, PFL and BKFC events.
 *   All 21 documents in `stories`.
 *
 * The same machine had previously bylined invented articles to ESPN and
 * Sherdog. That was found and cleaned on 2026-07-29 - but nobody checked
 * whether it was still running, so it quietly refilled different collections.
 *
 * That is the failure this guard exists to prevent. Deleting the data is not a
 * fix; the generator stopping is the fix, and a fix nothing enforces is a fix
 * that lasts until the next person restores a line that looks harmless.
 *
 * Impersonating a real company and announcing partnerships that do not exist is
 * not untidiness. It is Australian Consumer Law s29, on a site that is about to
 * be shown to councils and funders.
 *
 * Static, offline, free: no cloud calls, no credentials, no billing.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LIB = join(ROOT, "lib");

// Calling any of these starts a generator writing to production.
const FORBIDDEN_CALLS = [
  { pattern: /\bbootSwarm\s*\(/, name: "bootSwarm()" },
  { pattern: /\bstartContentGeneration\s*\(/, name: "startContentGeneration()" },
  { pattern: /\bgenerateAndPublish\s*\(/, name: "generateAndPublish()" },
];

// Declaring the method is fine. Calling it is not. The class stays in the tree
// because swarm_3_orchestrator and dfc_health_engine read it from Provider -
// removing it breaks them, and not booting it is the part that matters.
const DECLARATION = /^\s*(Future<[^>]*>|void|Stream<[^>]*>)\s+\w+\s*\(/;

function* dartFiles(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "generated" || entry.startsWith(".")) continue;
      yield* dartFiles(full);
    } else if (entry.endsWith(".dart")) {
      yield full;
    }
  }
}

const violations = [];

for (const file of dartFiles(LIB)) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, i) => {
    const code = line.split("//")[0];
    if (!code.trim()) return;
    if (DECLARATION.test(code)) return;

    for (const { pattern, name } of FORBIDDEN_CALLS) {
      if (pattern.test(code)) {
        violations.push({
          file: relative(ROOT, file).replace(/\\/g, "/"),
          line: i + 1,
          call: name,
          text: line.trim(),
        });
      }
    }
  });
}

if (violations.length === 0) {
  console.log("content-generator guard: clean (no generator is booted)");
  process.exit(0);
}

console.error("");
console.error("CONTENT GENERATOR IS BOOTED - build failed");
console.error("");
for (const v of violations) {
  console.error(`  ${v.file}:${v.line}`);
  console.error(`      ${v.text}`);
  console.error("");
}
console.error(
  "A generator writing to posts, events or stories puts fabricated content in\n" +
    "front of the public under the names of real companies. It produced 123 of\n" +
    "125 posts and 31 of 38 events before it was stopped.\n" +
    "\n" +
    "If you genuinely need generated content, write it to a collection nothing\n" +
    "renders, stamp every document with source, and never let it reach the\n" +
    "collections the app reads.",
);
process.exit(1);
