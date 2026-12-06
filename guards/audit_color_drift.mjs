#!/usr/bin/env node
/**
 * Colour drift audit.
 *
 * DFC defines 17 colour tokens and then, in feature code, writes raw hex
 * anyway. That is usually described as "hardcoded colours", which makes it
 * sound like a tidiness problem. It is not. Measured on 2026-08-04 the app
 * used 79 DIFFERENT near-blacks across 213 sites, and `AppColors.bg` — the
 * actual background token — accounted for 8 of them while an undeclared
 * `0xFF0A0E1A` accounted for 24.
 *
 * Nobody chose that. Two panels a few units apart in tone, side by side, is
 * the specific thing that makes an interface look homemade: too small to name,
 * impossible to unsee.
 *
 * The naive fix — replace every hex literal with the nearest token — would be
 * worse than the disease, because some literals are load-bearing:
 *
 *   - third-party brand colours (a Facebook share button is #1877F2 and
 *     nothing else; restyling it to our palette is a defect, not a cleanup)
 *   - generated art palettes, where the point is that they differ per gym
 *   - deliberate tinted blacks (#1A0A2E is a purple-black, not a drifted bg)
 *
 * So this tool sorts every literal into three buckets and only ever rewrites
 * the first two:
 *
 *   EXACT   — bit-identical to a token. Always a replacement.
 *   NEAR    — within THRESHOLD per channel of a token, and not on the
 *             protected list. Drift; the author meant the token.
 *   KEEP    — everything else. Reported, never touched, because deciding
 *             these needs eyes on the running app.
 *
 * Usage:
 *   node guards/audit_color_drift.mjs            # report only
 *   node guards/audit_color_drift.mjs --fix      # apply EXACT + NEAR
 *   node guards/audit_color_drift.mjs --check    # exit 1 if any EXACT remain
 *
 * --check is the CI form: it fails only on EXACT duplicates, which are never
 * defensible, so the build can enforce "do not re-add a literal that already
 * has a name" without ever blocking a legitimate one-off.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LIB = join(ROOT, "lib");
const TOKENS_FILE = join(LIB, "colors.dart");

/** Per-channel distance below which a literal is treated as drift, not intent. */
const THRESHOLD = 10;

/**
 * Files that define the palette. Their literals ARE the source of truth, so
 * rewriting them would be circular.
 */
const TOKEN_SOURCES = [
  "lib/colors.dart",
];

/**
 * Colours owned by someone else. These must survive any cleanup: a share
 * button rendered in our palette instead of the platform's is wrong, and in
 * several cases the brand guidelines that let us use the mark at all require
 * the exact value.
 */
const PROTECTED = new Map([
  ["FF1877F2", "Facebook"],
  ["FF1DA1F2", "Twitter"],
  ["FF1D9BF0", "X"],
  ["FF00F2EA", "TikTok"],
  ["FFE4405F", "Instagram"],
  ["FF25D366", "WhatsApp"],
  ["FF0A66C2", "LinkedIn"],
  ["FF5865F2", "Discord"],
  ["FFFF0000", "YouTube"],
  ["FF6772E5", "Stripe"],
  ["FF000000", "true black — scrims and shadows, not a surface"],
  ["FFFFFFFF", "true white — ink and highlights, not a surface"],
]);

/** Directories with no bearing on what a user sees. */
const SKIP_DIRS = new Set(["imported_dfc_app", "root_strays"]);

/**
 * The `const ` prefix is part of the match on purpose. `const Color(0xFF0B0E13)`
 * cannot become `const AppColors.bg` — Dart does not allow `const` in front of
 * a field reference, and leaving it produces a file that will not parse. The
 * token is already a compile-time constant, so dropping the keyword is both
 * required and harmless.
 */
const LITERAL = /(?:const\s+)?Color\(0x([0-9A-Fa-f]{8})\)/g;

const IMPORT = "import 'package:dfc_open/colors.dart';";

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(
    "Usage: node guards/audit_color_drift.mjs [--check | --fix]\n" +
      "  --check  Exit nonzero when exact token duplicates are found.\n" +
      "  --fix    Replace exact and near-token literals.",
  );
  process.exit(0);
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (!SKIP_DIRS.has(entry)) walk(full, out);
    } else if (entry.endsWith(".dart")) {
      out.push(full);
    }
  }
  return out;
}

function channels(hex) {
  return [
    parseInt(hex.slice(0, 2), 16), // alpha
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
    parseInt(hex.slice(6, 8), 16),
  ];
}

function loadTokens() {
  const src = readFileSync(TOKENS_FILE, "utf8");
  const re =
    /static const Color ([A-Za-z0-9_]+) = Color\(0x([0-9A-Fa-f]{8})\)/g;
  const tokens = [];
  const seen = new Set();
  for (const m of src.matchAll(re)) {
    const hex = m[2].toUpperCase();
    // neonSky and neonCyan are the same value; the first name wins so the
    // rewrite is deterministic rather than depending on file order.
    if (seen.has(hex)) continue;
    seen.add(hex);
    tokens.push({ name: m[1], hex, ch: channels(hex) });
  }
  return tokens;
}

/** Nearest token by largest per-channel delta, opaque colours only. */
function nearest(hex, tokens) {
  const ch = channels(hex);
  let best = null;
  for (const t of tokens) {
    if (t.ch[0] !== ch[0]) continue; // never change opacity
    const d = Math.max(
      Math.abs(t.ch[1] - ch[1]),
      Math.abs(t.ch[2] - ch[2]),
      Math.abs(t.ch[3] - ch[3]),
    );
    if (!best || d < best.dist) best = { token: t, dist: d };
  }
  return best;
}

const fix = process.argv.includes("--fix");
const check = process.argv.includes("--check");

const tokens = loadTokens();
const files = walk(LIB).filter(
  (f) => !TOKEN_SOURCES.some((p) => relative(ROOT, f).replace(/\\/g, "/").startsWith(p)),
);

const buckets = { EXACT: new Map(), NEAR: new Map(), KEEP: new Map() };
let rewritten = 0;
let filesTouched = 0;

for (const file of files) {
  const src = readFileSync(file, "utf8");
  const replacements = new Map();

  for (const m of src.matchAll(LITERAL)) {
    const hex = m[1].toUpperCase();
    const near = nearest(hex, tokens);

    let bucket, note;
    if (near && near.dist === 0) {
      bucket = "EXACT";
      note = near.token.name;
    } else if (PROTECTED.has(hex)) {
      bucket = "KEEP";
      note = PROTECTED.get(hex);
    } else if (near && near.dist <= THRESHOLD) {
      bucket = "NEAR";
      note = `${near.token.name} (max delta ${near.dist})`;
    } else {
      bucket = "KEEP";
      note = near ? `nearest ${near.token.name}, delta ${near.dist}` : "no token";
    }

    const key = `${hex} -> ${note}`;
    buckets[bucket].set(key, (buckets[bucket].get(key) ?? 0) + 1);

    if (fix && (bucket === "EXACT" || bucket === "NEAR")) {
      // Record the mapping only. Rewriting here with replaceAll(m[0], ...) is
      // wrong and produced 34 analyzer errors on the first run: when the bare
      // `Color(0xFF1A2744)` is the match, replaceAll also strikes it out of
      // `const Color(0xFF1A2744)` elsewhere in the file, leaving the literal
      // text `const AppColors.border` — which Dart parses as a constant
      // constructor call on a class that has none. The substitution has to
      // happen in ONE regex pass so the `const ` prefix is always consumed
      // with the literal it belongs to.
      replacements.set(hex, near.token.name);
    }
  }

  // One pass over the file, so every literal — const-prefixed or bare — is
  // matched and consumed exactly once.
  let out = src;
  if (replacements.size) {
    out = src.replace(LITERAL, (whole, hex) => {
      const token = replacements.get(hex.toUpperCase());
      if (!token) return whole;
      rewritten++;
      return `AppColors.${token}`;
    });
  }

  if (out !== src) {
    // Add the import only when the file does not already reach AppColors by
    // some path — several files import it relatively, and a duplicate import
    // is an analyzer error rather than a no-op.
    if (!/app_colors\.dart/.test(out)) {
      const imports = [...out.matchAll(/^import .*;$/gm)];
      if (imports.length) {
        const last = imports[imports.length - 1];
        const at = last.index + last[0].length;
        out = `${out.slice(0, at)}\n${IMPORT}${out.slice(at)}`;
      } else {
        out = `${IMPORT}\n${out}`;
      }
    }
    writeFileSync(file, out);
    filesTouched++;
  }
}

const total = (b) => [...buckets[b].values()].reduce((a, c) => a + c, 0);

for (const b of ["EXACT", "NEAR", "KEEP"]) {
  const rows = [...buckets[b].entries()].sort((a, c) => c[1] - a[1]);
  console.log(`\n${b}  —  ${rows.length} distinct, ${total(b)} uses`);
  for (const [key, n] of rows.slice(0, b === "KEEP" ? 15 : 40)) {
    console.log(`  ${String(n).padStart(4)}  ${key}`);
  }
  if (rows.length > (b === "KEEP" ? 15 : 40)) {
    console.log(`  ... ${rows.length - (b === "KEEP" ? 15 : 40)} more`);
  }
}

if (fix) {
  console.log(
    `\nRewrote ${rewritten} literals across ${filesTouched} files. ` +
      `Add the AppColors import where analyze reports it missing.`,
  );
}

if (check && total("EXACT") > 0) {
  console.error(
    `\nFAIL: ${total("EXACT")} literals duplicate a token that already has a ` +
      `name. Use the token.`,
  );
  process.exit(1);
}
