#!/usr/bin/env node
/**
 * Verifies the package's declared identity and its repository license.
 *
 *   node guards/verify_license_matches_project.mjs
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const fail = [];
const license = readFileSync(join(ROOT, "LICENSE"), "utf8");
const manifest = readFileSync(join(ROOT, "pubspec.yaml"), "utf8");

if (!/^\s*Apache License\s*$/m.test(license) || !/Version 2\.0/.test(license)) {
  fail.push("LICENSE must identify the Apache License, Version 2.0.");
}
if (!/^name:\s*dfc_open\s*$/m.test(manifest)) {
  fail.push("pubspec.yaml must declare the dfc_open package.");
}
if (!/^publish_to:\s*none\s*$/m.test(manifest)) {
  fail.push("pubspec.yaml must keep this extracted package unpublished.");
}

if (fail.length) {
  console.error("FAIL: project license metadata is inconsistent.\n");
  for (const message of fail) console.error(`  - ${message}`);
  process.exit(1);
}

console.log("OK: dfc_open is unpublished and identifies its Apache-2.0 license.");
