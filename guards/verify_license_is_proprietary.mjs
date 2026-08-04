#!/usr/bin/env node
/**
 * Asserts the repository cannot be read as permissively licensed.
 *
 * Two separate incidents, both of which would have let someone fork and sell
 * the platform:
 *
 *   2026-08-03 — LICENSE actually WAS the MIT License, contradicting the IP
 *   charter in legal/ and the commercial position of the product.
 *
 *   2026-08-04 — after the file was corrected, a historical note at its foot
 *   quoted what MIT grants, and GitHub's licence detector matched it. The
 *   repository page displayed "MIT License" above a file whose first operative
 *   sentence is "NO LICENCE IS GRANTED". The badge is what people read.
 *
 * The second one is the reason this guard checks for permissive PHRASING and
 * not just for a permissive licence. A licence file is machine-read as well as
 * human-read, and an explanation of a licence scans the same as the licence.
 *
 *   node tools/verify_license_is_proprietary.mjs
 */

import { readFileSync } from "node:fs";

const fail = [];

// ── the root licence ────────────────────────────────────────────────────────
const license = readFileSync("LICENSE", "utf8");

if (!/NO LICENCE IS GRANTED|NO LICENSE IS GRANTED/i.test(license)) {
  fail.push("LICENSE no longer states that no licence is granted.");
}
if (!/PROPRIETARY/i.test(license)) {
  fail.push("LICENSE no longer declares the Software proprietary.");
}

// Phrases that make a licence scanner classify this as permissive. Quoting
// them "just to explain the history" is exactly what caused the 2026-08-04
// misdetection — put that in docs/legal/LICENCE-HISTORY.md instead.
const PERMISSIVE = [
  "Permission is hereby granted, free of charge",
  "to deal in the Software without restriction",
  "including without limitation the rights to use, copy, modify, merge",
  "Redistribution and use in source and binary forms",
  "Licensed under the Apache License",
  "GNU GENERAL PUBLIC LICENSE",
];
for (const phrase of PERMISSIVE) {
  if (license.toLowerCase().includes(phrase.toLowerCase())) {
    fail.push(
      `LICENSE contains permissive boilerplate: "${phrase}". ` +
        `A scanner will classify this repository as open source.`,
    );
  }
}

// ── package manifest ────────────────────────────────────────────────────────
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
if (pkg.license !== "UNLICENSED") {
  fail.push(
    `package.json license is "${pkg.license}", expected "UNLICENSED". ` +
      `npm treats anything else as a public grant.`,
  );
}
if (pkg.private !== true) {
  fail.push(
    'package.json is missing `"private": true`, which is the only thing ' +
      "preventing an accidental `npm publish` of the entire platform.",
  );
}

if (fail.length) {
  console.error("FAIL: this repository could be read as open source.\n");
  for (const f of fail) console.error(`  - ${f}`);
  process.exit(1);
}

console.log("OK: licence is proprietary and unambiguous to scanners.");
