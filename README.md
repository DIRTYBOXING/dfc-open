# DFC Open

Build guards and a small piece of domain modelling, extracted from
[Data Fight Central](https://www.datafightcentral.com) — an Australian combat
sports platform.

The platform itself is closed. This repository is the part that is useful to
somebody else.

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

### `guards/audit_color_drift.mjs`

Sorts every `Color(0x…)` literal into three buckets against your design tokens:
identical to a token that already has a name, close enough to be drift, or
genuinely deliberate. It rewrites the first two and never touches the third.

The distinction matters. Run on a real codebase this found **79 different
near-blacks across 213 places** — but a blind sweep would also have restyled
the Facebook share button, because `#1877F2` is Facebook's blue and nothing
else. Third-party brand colours, generated art palettes and deliberate tints
are reported and left alone.

### `guards/verify_no_content_generators.mjs`

Fails the build if anything can start an automated content generator. Written
after one fabricated 239 posts and events under real promoters' names.

### `guards/verify_license_matches_project.mjs`

Checks that the project manifest identifies this package and keeps it
unpublished, and that the root `LICENSE` is Apache License 2.0.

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
