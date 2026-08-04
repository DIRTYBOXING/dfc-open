import 'package:flutter/material.dart';

/// The subset of Data Fight Central's palette that the discipline model uses.
///
/// The private copy of `dfc_disciplines.dart` imports the platform's full
/// `AppColors`, which is several hundred lines and carries surfaces, borders
/// and gradients that mean nothing outside the app. Exporting that would have
/// shipped a wall of irrelevant tokens; exporting the discipline file without
/// it shipped something that did not compile.
///
/// So the export rewrites the import to point here, and here is only what is
/// actually referenced. Anyone using this in their own project should replace
/// it with their own palette — that is the point of it being one small file.
class AppColors {
  AppColors._();

  static const Color brandRed = Color(0xFFE23B30);
  static const Color brandAmber = Color(0xFFFF9D2F);
  static const Color neonAmber = Color(0xFFFFC46B);
  static const Color neonGreen = Color(0xFF3FA46A);
  static const Color neonCyan = Color(0xFF5AA9E6);
  static const Color neonPurple = Color(0xFF9B5DE5);
  static const Color neonPink = Color(0xFFF2673F);
}
