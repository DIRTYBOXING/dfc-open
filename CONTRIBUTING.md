# Contributing

Issues and pull requests are welcome. For changes:

1. Keep the package focused on its exported combat-discipline model and
   standalone guards.
2. Run the guards from the repository root:

   ```sh
   node guards/verify_boot_overlay_releases.mjs
   node guards/audit_color_drift.mjs --check
   node guards/verify_no_content_generators.mjs
   node guards/verify_license_matches_project.mjs
   ```

3. If Flutter is installed, run:

   ```sh
   flutter pub get
   flutter analyze
   flutter test
   ```

Include the behavior changed and the checks run in your pull request
description. Do not include credentials or private user data.

## Pull Request Walkthrough

1. **Fork and clone** the repository, then create a branch from `main`:
   ```sh
   git checkout -b fix/short-description
   ```
2. **Make your change** and keep it focused on one issue.
3. **Run the guards and tests** from the repository root:
   ```sh
   node guards/verify_boot_overlay_releases.mjs
   node guards/audit_color_drift.mjs --check
   node guards/verify_no_content_generators.mjs
   node guards/verify_license_matches_project.mjs
   ```
   If Flutter is installed, also run `flutter analyze` and `flutter test`.
4. **Commit and push** your branch to your fork, then open a pull request
   against `main` listing the behavior changed and the checks you ran.
