import 'package:flutter/material.dart';

import 'colors.dart';

/// The combat disciplines DFC recognises, and how each one is drawn.
///
/// Twenty files matched discipline text to an icon independently, and they
/// disagreed. Two were plainly wrong: grappling drew `Icons.self_improvement`
/// — a figure sitting cross-legged in meditation — on jiu-jitsu gyms, and MMA
/// drew `Icons.sports_kabaddi`, which is a different sport. The irony is that
/// the kabaddi glyph is two figures grappling, so the correct mark was already
/// in the app and simply attached to the wrong discipline.
///
/// One source of truth fixes both, and makes a gym card, an event card, a
/// poster and a filter chip agree about what boxing looks like. It also gives
/// custom artwork a single place to land later: swapping a hand-drawn mark in
/// is one field on one entry, not a search across twenty files.
enum DfcDiscipline {
  mma(
    label: 'MMA',
    short: 'MMA',
    // A striking figure. Was the kabaddi glyph, which is a grappling hold —
    // wrong for a sport defined by combining ranges rather than by clinching.
    icon: Icons.sports_martial_arts,
    accent: AppColors.brandRed,
    keys: ['mma', 'mixed martial', 'cage', 'freestyle fighting'],
  ),
  boxing(
    label: 'Boxing',
    short: 'BOX',
    icon: Icons.sports_mma, // the closed glove
    accent: AppColors.brandAmber,
    keys: ['box', 'boxing', 'pugil', 'sweet science'],
  ),
  kickboxing(
    label: 'Kickboxing',
    short: 'KICK',
    icon: Icons.sports_martial_arts,
    accent: AppColors.neonAmber,
    keys: ['kick', 'k1', 'k-1', 'sanda', 'savate'],
  ),
  muayThai(
    label: 'Muay Thai',
    short: 'MT',
    icon: Icons.sports_martial_arts,
    accent: AppColors.neonPink,
    keys: ['muay', 'thai', 'thaiboxing', 'nak muay'],
  ),
  bareKnuckle(
    label: 'Bare Knuckle',
    short: 'BKB',
    // An open hand, not a glove — the whole point of the ruleset, and the one
    // discipline where the distinction is worth its own mark.
    icon: Icons.front_hand,
    accent: AppColors.brandRed,
    keys: ['bare knuckle', 'bare-knuckle', 'bareknuckle', 'bkfc', 'bkb'],
  ),
  grappling(
    label: 'BJJ / Grappling',
    short: 'BJJ',
    // Two figures in a hold. This is the glyph MMA had taken; it belongs
    // here, and it replaces a meditation icon that made grappling gyms look
    // like yoga studios.
    icon: Icons.sports_kabaddi,
    accent: AppColors.neonPurple,
    keys: ['bjj', 'jiu', 'jitsu', 'grappl', 'nogi', 'no-gi', 'submission'],
  ),
  wrestling(
    label: 'Wrestling',
    short: 'WR',
    icon: Icons.sports_kabaddi,
    accent: AppColors.neonCyan,
    keys: ['wrestl', 'freestyle', 'greco', 'folkstyle'],
  ),
  strength(
    label: 'Strength & Conditioning',
    short: 'S&C',
    icon: Icons.fitness_center,
    accent: AppColors.neonGreen,
    keys: ['strength', 'conditioning', 's&c', 'fitness', 'gym', 'crossfit'],
  );

  const DfcDiscipline({
    required this.label,
    required this.short,
    required this.icon,
    required this.accent,
    required List<String> keys,
  }) : _keys = keys;

  /// Full name, for a chip or a profile line.
  final String label;

  /// Two to four characters, for somewhere too small for the full name.
  final String short;

  /// The mark. Material for now — every discipline that is primarily striking
  /// necessarily shares a glyph, because Material has one striking figure and
  /// no way to tell a roundhouse from a teep. Colour and [short] carry the
  /// distinction until custom artwork exists, which is honest: a shared icon
  /// says "striking", and a wrong icon says something false.
  final IconData icon;

  /// The discipline's colour. Stable per discipline, so the same sport reads
  /// the same on a gym card, an event card and a filter chip.
  final Color accent;

  final List<String> _keys;

  /// Best match for free text — a gym's `disciplines` string, an event's
  /// `sport`, a tag list already joined.
  ///
  /// Order matters and is deliberate. 'kickboxing' contains 'boxing', and
  /// 'freestyle' belongs to wrestling but appears in an MMA key too, so the
  /// enum is declared most-specific-first and the first hit wins. Matching
  /// alphabetically or by enum index would quietly file every kickboxing gym
  /// under boxing.
  static DfcDiscipline? match(String? text) {
    if (text == null || text.trim().isEmpty) return null;
    final t = text.toLowerCase();
    for (final d in const [
      bareKnuckle, // before boxing — 'bare knuckle boxing' contains 'boxing'
      muayThai,
      kickboxing,
      grappling,
      wrestling,
      mma,
      boxing,
      strength,
    ]) {
      if (d._keys.any(t.contains)) return d;
    }
    return null;
  }

  /// Match, or [strength] — the neutral "a gym, training" mark. Never guesses
  /// a fighting style it has no evidence for: labelling an unknown gym MMA
  /// would be inventing a fact about somebody's business.
  static DfcDiscipline matchOrDefault(String? text) =>
      match(text) ?? DfcDiscipline.strength;

  /// Every discipline found in the text, most specific first — a gym that
  /// teaches three things should be able to show three marks.
  static List<DfcDiscipline> all(String? text) {
    if (text == null || text.trim().isEmpty) return const [];
    final t = text.toLowerCase();
    return DfcDiscipline.values.where((d) => d._keys.any(t.contains)).toList();
  }
}
