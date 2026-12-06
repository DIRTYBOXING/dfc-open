import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GUARD_SRC = fileURLToPath(new URL('../guards/audit_color_drift.mjs', import.meta.url));

function makeSandbox(files) {
  const root = mkdtempSync(join(tmpdir(), 'dfc-color-drift-'));
  mkdirSync(join(root, 'guards'), { recursive: true });
  mkdirSync(join(root, 'lib'), { recursive: true });
  copyFileSync(GUARD_SRC, join(root, 'guards', 'audit_color_drift.mjs'));
  for (const [rel, content] of Object.entries(files)) {
    const full = join(root, rel);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, content, 'utf8');
  }
  return root;
}

function runGuard(root, args = []) {
  return spawnSync(process.execPath, [join(root, 'guards', 'audit_color_drift.mjs'), ...args], {
    cwd: root,
    encoding: 'utf8',
  });
}

test('missing colour file fails with non-zero exit', () => {
  const root = makeSandbox({
    'lib/main.dart': 'const c = Color(0xFF0B0E13);\n',
  });
  try {
    const res = runGuard(root, ['--check']);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /ENOENT|colors\.dart/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('extra colour literal outside palette is reported as KEEP and passes --check', () => {
  const root = makeSandbox({
    'lib/colors.dart': 'class AppColors {\n  static const Color bg = Color(0xFF0B0E13);\n}\n',
    'lib/feature.dart': 'const accent = Color(0xFF12AB34);\n',
  });
  try {
    const res = runGuard(root, ['--check']);
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /EXACT\s+—\s+0 distinct, 0 uses/);
    assert.match(res.stdout, /KEEP\s+—\s+1 distinct, 1 uses/);
    assert.match(res.stdout, /FF12AB34/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('renamed colour token is caught by --check and rewritten to new name by --fix', () => {
  const root = makeSandbox({
    'lib/colors.dart': 'class AppColors {\n  static const Color canvas = Color(0xFF0B0E13);\n}\n',
    'lib/feature.dart': "import 'package:dfc_open/colors.dart';\nconst bg = Color(0xFF0B0E13);\n",
  });
  try {
    const checkRes = runGuard(root, ['--check']);
    assert.equal(checkRes.status, 1);
    assert.match(checkRes.stdout, /FF0B0E13 -> canvas/);
    assert.match(checkRes.stderr, /FAIL: 1 literals duplicate a token/);

    const fixRes = runGuard(root, ['--fix']);
    assert.equal(fixRes.status, 0, fixRes.stderr);
    const updated = readFileSync(join(root, 'lib', 'feature.dart'), 'utf8');
    assert.match(updated, /AppColors\.canvas/);
    assert.doesNotMatch(updated, /Color\(0xFF0B0E13\)/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
