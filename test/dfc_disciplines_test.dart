import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:dfc_open/dfc_disciplines.dart';

void main() {
  group('DfcDiscipline.match — specificity', () {
    // These four are the entire reason match() iterates an explicit list
    // instead of DfcDiscipline.values. Every one of them is a substring trap
    // that the old per-file string ladders fell into.
    test('kickboxing is not filed as boxing', () {
      expect(DfcDiscipline.match('Kickboxing'), DfcDiscipline.kickboxing);
      expect(DfcDiscipline.match('kickboxing & mma'), DfcDiscipline.kickboxing);
    });

    test('bare knuckle boxing is not filed as boxing', () {
      expect(DfcDiscipline.match('Bare Knuckle Boxing'),
          DfcDiscipline.bareKnuckle);
      expect(DfcDiscipline.match('BKFC'), DfcDiscipline.bareKnuckle);
    });

    test('muay thai wins over the generic striking entries', () {
      expect(DfcDiscipline.match('Muay Thai'), DfcDiscipline.muayThai);
      expect(DfcDiscipline.match('muay thai kickboxing'),
          DfcDiscipline.muayThai);
    });

    test('grappling wins over mma when both appear', () {
      expect(DfcDiscipline.match('BJJ / MMA'), DfcDiscipline.grappling);
    });
  });

  group('DfcDiscipline.match — real-world text', () {
    // The old carousel switched on exact lowercase strings, so anything not
    // spelled precisely fell through to a default glove. These are the shapes
    // gym and event records actually arrive in.
    test('matches inside a longer description', () {
      expect(
        DfcDiscipline.match('Mixed Martial Arts and strength work'),
        DfcDiscipline.mma,
      );
    });

    test('is case insensitive and tolerates separators', () {
      expect(DfcDiscipline.match('BOXING'), DfcDiscipline.boxing);
      expect(DfcDiscipline.match('Boxing · Fitness'), DfcDiscipline.boxing);
    });

    test('null and empty yield no match rather than a guess', () {
      expect(DfcDiscipline.match(null), isNull);
      expect(DfcDiscipline.match(''), isNull);
      expect(DfcDiscipline.match('   '), isNull);
    });

    test('unknown text falls back to training, never to a fighting style', () {
      // Inventing a discipline would be asserting something false about a
      // real business, which is the same failure class as the fabricated
      // content this platform has already had to purge.
      final d = DfcDiscipline.matchOrDefault('Community centre');
      expect(d, DfcDiscipline.strength);
      expect(d.icon, Icons.fitness_center);
    });
  });

  group('the two icons that were wrong', () {
    test('grappling is not the meditation glyph', () {
      expect(DfcDiscipline.grappling.icon, isNot(Icons.self_improvement));
      expect(DfcDiscipline.grappling.icon, Icons.sports_kabaddi);
    });

    test('mma is not the kabaddi glyph', () {
      expect(DfcDiscipline.mma.icon, isNot(Icons.sports_kabaddi));
      expect(DfcDiscipline.mma.icon, Icons.sports_martial_arts);
    });

    test('no discipline uses self_improvement', () {
      for (final d in DfcDiscipline.values) {
        expect(d.icon, isNot(Icons.self_improvement), reason: d.name);
      }
    });
  });

  test('all() finds every discipline a multi-sport gym teaches', () {
    final found = DfcDiscipline.all('MMA, BJJ and Muay Thai');
    expect(found, contains(DfcDiscipline.mma));
    expect(found, contains(DfcDiscipline.grappling));
    expect(found, contains(DfcDiscipline.muayThai));
  });

  test('every discipline has a usable short label', () {
    for (final d in DfcDiscipline.values) {
      expect(d.short.length, lessThanOrEqualTo(4), reason: d.name);
      expect(d.short, d.short.toUpperCase(), reason: d.name);
      expect(d.label.trim(), isNotEmpty, reason: d.name);
    }
  });
}
