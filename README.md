# DFC Open

Build guards and a small piece of domain modelling, extracted from
[Data Fight Central](https://www.datafightcentral.com) — an Australian combat
sports platform.

The platform itself is closed. This repository is the part that is useful to
somebody else.

## Why these files

Every guard here exists because the bug it prevents actually shipped, to
production, on a live site. Each one is a few lines of Node with no
dependencies, and each is verified in both directions: it passes the fixed
code, and it fails the bug reintroduced.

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
still exists.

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

### `guards/verify_license_is_proprietary.mjs`

Checks a repository cannot be read as permissively licensed — and checks for
permissive *phrasing*, not just a permissive licence. That is the real failure
mode: a `LICENSE` file was corrected to proprietary, but a note at the foot
explaining that it *used* to be MIT quoted the MIT grant, and the licence
scanner matched it. The repository page displayed "MIT License" above a file
whose first operative sentence was "NO LICENCE IS GRANTED".

A scanner cannot tell an explanation of a licence from a licence.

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

Paths are assumed relative to a repository root — `web/index.html` for the boot
guard, `lib/` and `lib/core/theme/app_colors.dart` for the colour audit. Adjust
the constants at the top of each file.

## The idea behind all of it

Every bug these guards catch passed static analysis. `flutter analyze` was
clean for all of them.

Static analysis proves code is *well-formed*, not that it *works* — and HTML,
fonts, licences and config files have no compiler at all. That gap is where
the expensive bugs live, and a guard is a few lines of code that closes one
permanently.

**Assets have no compiler. Write the test yourself.**

## Contributing

Issues and pull requests are welcome, particularly new guards in the same
spirit: a real bug that shipped, a check that would have caught it, and proof
it fails when the bug comes back.

## Licence

Apache License 2.0 — see `LICENSE`. Free to use commercially, including in
closed-source products.
