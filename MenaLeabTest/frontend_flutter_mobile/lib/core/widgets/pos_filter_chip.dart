import 'package:flutter/material.dart';

import '../config/pos_theme.dart';

/// Ported from `frontend-flutter-pos/lib/core/widgets/pos_filter_chip.dart`
/// (minus the mouse-hover states — this is a touch app).
///
/// A pill-shaped on/off chip for list filters and sort switches. On, it is a
/// solid main-color fill (fully opaque) with white text; off, it is a plain
/// outlined pill.
class PosFilterChip extends StatelessWidget {
  const PosFilterChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final fill = selected ? PosTheme.primaryGreen : PosTheme.backgroundPageOf(context);
    final border = selected ? PosTheme.primaryGreen : PosTheme.borderColorOf(context);
    final textColor = selected ? Colors.white : PosTheme.textSecondaryOf(context);

    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(PosTheme.radiusPill),
          onTap: onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            // Centers the label when a caller stretches this chip to fill a
            // wider box (e.g. Expanded in a segmented-style toggle) — a
            // no-op at the chip's own natural (shrink-wrapped) size.
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: fill,
              borderRadius: BorderRadius.circular(PosTheme.radiusPill),
              border: Border.all(color: border),
            ),
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: textColor,
                fontWeight: selected ? FontWeight.w600 : FontWeight.w400,
                fontSize: 13,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// A row of chips that wraps onto a second line when it doesn't fit the phone
/// width — so every chip is visible without hunting for a sideways scroll —
/// with the list screens' standard 16px side gutter.
class PosChipRow extends StatelessWidget {
  const PosChipRow({super.key, required this.children, this.padding});

  final List<Widget> children;

  /// Defaults to a 16px side gutter and 8px above.
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: padding ??
          const EdgeInsets.fromLTRB(
            PosTheme.spacingMd,
            PosTheme.spacingSm,
            PosTheme.spacingMd,
            0,
          ),
      child: SizedBox(
        width: double.infinity,
        child: Wrap(
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 8,
          runSpacing: 8,
          children: children,
        ),
      ),
    );
  }
}
