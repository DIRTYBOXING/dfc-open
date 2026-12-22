![DataFight Central. Free checks that stop bad bugs going live.](docs/banner.png)

# DFC Open

**Free checks that stop bad bugs before your users find them.**

[![CI](https://github.com/DIRTYBOXING/dfc-open/actions/workflows/ci.yml/badge.svg)](https://github.com/DIRTYBOXING/dfc-open/actions/workflows/ci.yml)
[![Licence: Apache 2.0](https://img.shields.io/badge/licence-Apache%202.0-FF9D2F)](LICENSE)

Every check here exists because the bug it catches really went live once. No dependencies. Free for anyone, including businesses.

| Check | The bug it stops |
|---|---|
| **Boot overlay** | Your loading screen fades, but phones can never scroll again |
| **Colour drift** | 79 slightly different blacks across one app |
| **Content generators** | Fake posts going out under real people's names |
| **Licence match** | Your licence and your project saying different things |

**Try it in one minute** (Node 20+):

```bash
git clone https://github.com/DIRTYBOXING/dfc-open.git
cd dfc-open
node guards/audit_color_drift.mjs
```

**New to open source?** Start with a [good first issue](https://github.com/DIRTYBOXING/dfc-open/labels/good%20first%20issue). **Did it save you a bug?** [Sponsor the work](https://github.com/sponsors/DIRTYBOXING).

From **DataFight Central**, Heath Ewart's tech name. These checks were built while making [Fight Central](https://www.datafightcentral.com), an Australian combat sports platform. The platform is closed. This is the part that's useful to everyone.

## Why these files

Every guard here exists because the bug it prevents actually shipped, to
production, on a live site. The guards are dependency-free Node scripts, and
CI parses and executes each one against this repository.

### `guards/verify_boot_overlay_releases.mjs`

A loading splash that locks page scrolling has to unlock it again. The obvious
way to write the unlock is wrong:

```css
html, body { overflow: hidden; }        /* the lock */
```
```js
document.body.style.overflow = '';      /* the "unlock" */
```

Clearing an **inline** style does not override a stylesheet rule — it falls
back to it. So the splash fades out and the scroll lock stays, permanently.

Desktop hides this completely. Flutter's canvas does its own scrolling and
never consults the body, so a mouse wheel works and every desktop check passes.
Touch scrolling goes through the body, so the site is frozen on a phone — which
is who opens a link somebody sends them.

The guard asserts the lock is scoped to a class, that something removes it,
that the removal is not behind an early return, and that a timeout fallback
still exists. It skips cleanly when `web/index.html` is absent, as it is in
this package.

A failure looks like this — real output from running the guard on a scratch
copy of this repository with the shipped bug reintroduced:

```text
FAIL: /path/to/web/index.html can trap a visitor behind the boot screen.

  - `html, body { overflow: hidden }` is unconditional. A visitor whose first-frame event never fires can never scroll. Scope it to html.dfc-booting.
  - Nothing removes the dfc-booting class, so the scroll lock is permanent.
  - handOff() never removes the dfc-booting class.
  - No timeout fallback calling handOff. If flutter-first-frame never fires, the overlay is permanent.
```

### `guards/audit_color_drift.mjs`

Sorts every `Color(0x…)` literal into three buckets against your design tokens:
identical to a token that already has a name, close enough to be drift, or
genuinely deliberate. It rewrites the first two and never touches the third.

The distinction matters. Run on a real codebase this found **79 different
near-blacks across 213 places** — but a blind sweep would also have restyled
the Facebook share button, because `#1877F2` is Facebook's blue and nothing
else. Third-party brand colours, generated art palettes and deliberate tints
are reported and left alone.

A failure looks like this — real output from `--check` on a scratch copy
containing one literal that duplicates the `brandRed` token and one protected
Facebook blue:

```text
EXACT  —  1 distinct, 1 uses
     1  FFE23B30 -> brandRed

NEAR  —  0 distinct, 0 uses

KEEP  —  1 distinct, 1 uses
     1  FF1877F2 -> Facebook

FAIL: 1 literals duplicate a token that already has a name. Use the token.
```

### `guards/verify_no_content_generators.mjs`

Fails the build if anything can start an automated content generator. Written
after one fabricated 239 posts and events under real promoters' names.

A failure looks like this — real output from a scratch copy where a refactor
restored one harmless-looking call:

```text
CONTENT GENERATOR IS BOOTED - build failed

  lib/scratch_coordinator.dart:3
      bootSwarm();

A generator writing to posts, events or stories puts fabricated content in
front of the public under the names of real companies. It produced 123 of
125 posts and 31 of 38 events before it was stopped.

If you genuinely need generated content, write it to a collection nothing
renders, stamp every document with source, and never let it reach the
collections the app reads.
```

### `guards/verify_license_matches_project.mjs`

Checks that the project manifest identifies this package and keeps it
unpublished, and that the root `LICENSE` is Apache License 2.0.

The plain-English example of the bug it prevents: a downstream project copies
this package, renames it in `pubspec.yaml` so it can be published under another
name — and keeps `publish_to: none` and the Apache-2.0 `LICENSE` as they are, or
swaps the licence without checking the manifest. Anyone using the fork now
disagrees about what they are allowed to do with the code. The guard fails the
build the moment manifest and licence stop describing the same package.

A failure looks like this — real output from a scratch copy whose `pubspec.yaml`
was renamed to `dfc_open_fork`:

```text
FAIL: project license metadata is inconsistent.

  - pubspec.yaml must declare the dfc_open package.
```

### `lib/dfc_disciplines.dart`

Matching free text to a combat discipline, with the substring traps that make
it harder than it looks: `kickboxing` contains `boxing`, `bare knuckle boxing`
contains both, and matching in declaration order files every kickboxing gym
under boxing. Unknown text falls back to a neutral training mark and never to
a fighting style, because guessing asserts something false about a real
business.

Tests included.

## Using them

No dependencies. Node 20+.

```bash
node guards/verify_boot_overlay_releases.mjs
node guards/audit_color_drift.mjs            # report
node guards/audit_color_drift.mjs --fix      # apply the unambiguous ones
node guards/audit_color_drift.mjs --check    # CI: fail on exact duplicates only
```

The guards locate the repository from their own file paths. The boot-overlay
guard reports a skip when `web/index.html` is absent, as it is in this package.
The colour audit reads tokens from `lib/colors.dart`.

See [CONTRIBUTING.md](CONTRIBUTING.md) for local checks and [SECURITY.md](SECURITY.md)
for vulnerability reporting.

## The idea behind all of it

Every bug these guards catch passed static analysis. `flutter analyze` was
clean for all of them.

Static analysis proves code is *well-formed*, not that it *works* — and HTML,
fonts, licences and config files have no compiler at all. That gap is where
the expensive bugs live, and a guard is a few lines of code that closes one
permanently.

**Assets have no compiler. Write the test yourself.**

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md)
for local validation steps.

## Licence

Apache License 2.0 — see `LICENSE`. Free to use commercially, including in
closed-source products.
