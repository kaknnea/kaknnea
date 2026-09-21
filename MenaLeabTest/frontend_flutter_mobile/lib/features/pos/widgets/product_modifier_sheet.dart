import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/currency_utils.dart';
import '../../../core/config/pos_theme.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/utils/bilingual.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../models/cart_models.dart';
import '../models/product_models.dart';
import '../providers/cart_provider.dart';

/// Ported from `frontend-flutter-pos/lib/features/pos/widgets/
/// product_modifier_sheet.dart` — ADAPTED, not a byte-for-byte port. The
/// STATE/VALIDATION/RESULT-BUILDING logic (`_selections` map, single vs.
/// multi-select toggling, per-group required-option validation,
/// `_selectedDelta`/`_selectedModifiers` derivations, and the exact
/// `CartItem` shape returned via `Navigator.pop`) is byte-identical to
/// source — that's the part callers (`setItemModifiers`/`addItem`) depend
/// on, and a mobile UI restyle must not change it. The VISUAL layout
/// (spacing, animation, exact typography) was simplified for a
/// bottom-sheet-on-a-phone context rather than reproducing every desktop
/// pixel value — see DAY_07.md section 10.
class ProductModifierSheet extends ConsumerStatefulWidget {
  final Product product;
  final CartItem? initialItem;

  const ProductModifierSheet({super.key, required this.product, this.initialItem});

  @override
  ConsumerState<ProductModifierSheet> createState() =>
      _ProductModifierSheetState();
}

class _ProductModifierSheetState extends ConsumerState<ProductModifierSheet> {
  int _qty = 1;
  final TextEditingController _noteCtl = TextEditingController();

  /// groupId -> set of selected optionIds. The "apply to all" selection —
  /// one shared combination for the whole [_qty] (the default behavior).
  final Map<int, Set<int>> _selections = {};
  bool _showValidation = false;

  /// Whether the cashier has switched to "Customize each" — only meaningful
  /// (and only shown) when [_canCustomizeEachUnit] is true; see
  /// [_isCustomizingEachUnit]. Left as-is (not reset) when quantity drops to
  /// 1 and the toggle disappears, so bumping quantity back up restores
  /// whatever the cashier already picked instead of discarding it.
  bool _customizeEachUnit = false;

  /// One selections map per unit, index-aligned 0.._qty-1 — only read/written
  /// while [_isCustomizingEachUnit] is true. Kept in sync with [_qty] by
  /// [_ensurePerUnitSelectionsSize], called whenever quantity or the toggle
  /// changes.
  final List<Map<int, Set<int>>> _perUnitSelections = [];
  int _activeUnitIndex = 0;
  bool _submitting = false;

  /// "Customize each" makes sense for more than one unit of a product that
  /// actually has modifier groups to vary — whether adding a fresh line or
  /// editing an existing one (see [ProductModifierSheet.initialItem]).
  /// Editing works the same way underneath: the original shared-modifier
  /// line is replaced with the new per-unit lines rather than updated in
  /// place — a single [CartItem] has one modifier selection, so once units
  /// differ it can no longer be that one line.
  bool get _canCustomizeEachUnit =>
      _qty > 1 && widget.product.modifierGroups.isNotEmpty;

  /// The effective mode: the toggle's own flag, gated by whether it's
  /// currently applicable at all — see [_canCustomizeEachUnit]'s doc comment
  /// for why this can be false even while [_customizeEachUnit] is still
  /// `true` underneath (quantity dropped to 1).
  bool get _isCustomizingEachUnit =>
      _customizeEachUnit && _canCustomizeEachUnit;

  /// Grows/shrinks [_perUnitSelections] to match [_qty]. New units are seeded
  /// with a copy of the current "apply to all" [_selections] (not a blank
  /// slate) so switching to "Customize each" starts from whatever was
  /// already picked, and clamps [_activeUnitIndex] into range. Must be
  /// called inside the same `setState` that changes [_qty] or
  /// [_customizeEachUnit].
  void _ensurePerUnitSelectionsSize() {
    while (_perUnitSelections.length < _qty) {
      _perUnitSelections.add({
        for (final entry in _selections.entries) entry.key: {...entry.value},
      });
    }
    while (_perUnitSelections.length > _qty) {
      _perUnitSelections.removeLast();
    }
    if (_activeUnitIndex >= _perUnitSelections.length) {
      _activeUnitIndex =
          _perUnitSelections.isEmpty ? 0 : _perUnitSelections.length - 1;
    }
  }

  /// The selections map the modifier-group checkboxes/radios currently read
  /// from and write to — [_selections] in the default "apply to all" mode, or
  /// the active unit's own map in "Customize each" mode. Returns the actual
  /// mutable map (not a copy), so toggling an option through this reference
  /// updates the right place either way.
  Map<int, Set<int>> get _activeSelectionsForEditing => _isCustomizingEachUnit
      ? _perUnitSelections[_activeUnitIndex]
      : _selections;

  void _increaseQty() {
    setState(() {
      _qty++;
      if (_customizeEachUnit) _ensurePerUnitSelectionsSize();
    });
  }

  void _decreaseQty() {
    setState(() {
      _qty--;
      if (_customizeEachUnit) {
        _ensurePerUnitSelectionsSize();
        // Dropping to a single unit exits "Customize each" (see
        // _canCustomizeEachUnit) and falls back to the shared _selections
        // map — carry over whatever unit 1 already had instead of reverting
        // to whatever _selections last held (likely nothing), which would
        // otherwise silently discard a choice the cashier already made and
        // immediately fail required-modifier validation on the next "Add".
        if (_qty == 1 && _perUnitSelections.isNotEmpty) {
          _selections
            ..clear()
            ..addAll({
              for (final entry in _perUnitSelections.first.entries)
                entry.key: {...entry.value},
            });
        }
      }
    });
  }

  @override
  void initState() {
    super.initState();
    final initial = widget.initialItem;
    if (initial != null) {
      _qty = initial.qty;
      _noteCtl.text = initial.note ?? '';
      for (final m in initial.selectedModifiers) {
        _selections.putIfAbsent(m.groupId, () => <int>{}).add(m.optionId);
      }
    }
  }

  @override
  void dispose() {
    _noteCtl.dispose();
    super.dispose();
  }

  double _deltaFor(Map<int, Set<int>> selections) {
    double total = 0;
    for (final group in widget.product.modifierGroups) {
      final selectedIds = selections[group.id] ?? const <int>{};
      for (final option in group.options) {
        if (selectedIds.contains(option.id)) {
          total += option.priceDelta;
        }
      }
    }
    return total;
  }

  double get _selectedDelta => _deltaFor(_selections);

  /// Sum of every unit's own price (base + that unit's own modifier delta) —
  /// used for the line-total preview while [_isCustomizingEachUnit], since
  /// units can now have different deltas and a flat `(price + delta) * qty`
  /// no longer applies.
  double get _customizeEachTotal {
    double total = 0;
    for (final unitSelections in _perUnitSelections) {
      total += widget.product.price + _deltaFor(unitSelections);
    }
    return total;
  }

  bool _isValidFor(Map<int, Set<int>> selections) {
    for (final group in widget.product.modifierGroups) {
      if (group.isRequired) {
        final selectedIds = selections[group.id] ?? const <int>{};
        if (selectedIds.isEmpty) return false;
      }
    }
    return true;
  }

  /// While [_isCustomizingEachUnit], every unit must independently satisfy
  /// the same required-group rule — one unit missing a required choice is
  /// still invalid even if the others are complete.
  bool get _isValid {
    if (_isCustomizingEachUnit) {
      return _perUnitSelections.every(_isValidFor);
    }
    return _isValidFor(_selections);
  }

  List<SelectedModifier> _resolveSelectedModifiers(
    Map<int, Set<int>> selections,
  ) {
    final lang = ref.read(appLanguageProvider);
    final List<SelectedModifier> result = [];
    for (final group in widget.product.modifierGroups) {
      final selectedIds = selections[group.id] ?? const <int>{};
      for (final option in group.options) {
        if (selectedIds.contains(option.id)) {
          result.add(SelectedModifier(
            groupId: group.id,
            groupName: group.localizedName(lang),
            optionId: option.id,
            optionName: option.localizedName(lang),
            priceDelta: option.priceDelta,
          ));
        }
      }
    }
    return result;
  }

  List<SelectedModifier> get _selectedModifiers =>
      _resolveSelectedModifiers(_selections);

  /// Short display summary for one unit's current selections, e.g. "50%" or
  /// "50%, Less Ice" — shown on that unit's chip in [_buildUnitSelector] so
  /// every unit's choice is visible without tapping through each one.
  String _shortSummaryFor(Map<int, Set<int>> selections) {
    final lang = ref.read(appLanguageProvider);
    final names = <String>[];
    for (final group in widget.product.modifierGroups) {
      final selectedIds = selections[group.id] ?? const <int>{};
      for (final option in group.options) {
        if (selectedIds.contains(option.id)) {
          names.add(option.localizedName(lang));
        }
      }
    }
    return names.join(', ');
  }

  void _toggleSingleSelect(int groupId, int optionId) {
    setState(() => _activeSelectionsForEditing[groupId] = {optionId});
  }

  void _toggleMultiSelect(int groupId, int optionId, bool selected) {
    setState(() {
      final set =
          _activeSelectionsForEditing.putIfAbsent(groupId, () => <int>{});
      if (selected) {
        set.add(optionId);
      } else {
        set.remove(optionId);
      }
    });
  }

  Future<void> _confirm() async {
    if (_submitting) return;
    if (!_isValid) {
      setState(() => _showValidation = true);
      return;
    }
    if (_isCustomizingEachUnit) {
      // Per-unit path: this sheet applies the cart mutation itself (there's
      // no single CartItem to hand back through the usual pop-a-value
      // contract once units can differ), then pops with no value — both
      // callers already no-op on a null result.
      setState(() => _submitting = true);
      final perUnitModifiers =
          _perUnitSelections.map(_resolveSelectedModifiers).toList();
      final cartNotifier = ref.read(cartProvider.notifier);
      final editingId = widget.initialItem?.id;
      if (editingId != null) {
        // Editing an existing shared-modifier line: remove it first (and
        // wait for it to land) so it doesn't stick around — or get
        // clobbered by — the new per-unit lines replacing it.
        await cartNotifier.removeItem(editingId);
      }
      await cartNotifier.addItemsWithPerUnitModifiers(
        product: widget.product,
        perUnitModifiers: perUnitModifiers,
        note: _noteCtl.text.trim().isEmpty ? null : _noteCtl.text.trim(),
      );
      if (mounted) Navigator.of(context).pop();
      return;
    }
    final initial = widget.initialItem;
    final cartItem = CartItem(
      id: initial?.id ?? DateTime.now().microsecondsSinceEpoch.toString(),
      product: widget.product,
      qty: _qty,
      addedAt: initial?.addedAt ?? DateTime.now().millisecondsSinceEpoch,
      note: _noteCtl.text.trim().isEmpty ? null : _noteCtl.text.trim(),
      discountAmount: initial?.discountAmount,
      selectedModifiers: _selectedModifiers,
    );
    Navigator.of(context).pop(cartItem);
  }

  @override
  Widget build(BuildContext context) {
    final product = widget.product;
    final lang = ref.watch(appLanguageProvider);
    final cur = watchCurrency(ref);
    final l10n = context.l10n;
    final lineTotal = _isCustomizingEachUnit
        ? _customizeEachTotal
        : (product.price + _selectedDelta) * _qty;
    // The selections the group widgets below currently show and edit.
    final activeSelections = _activeSelectionsForEditing;

    return Container(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(
              PosTheme.spacingLg, PosTheme.spacingLg, PosTheme.spacingLg, PosTheme.spacingLg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                product.localizedName(lang),
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: PosTheme.spacingMd),
              // "Apply to all" / "Customize each" — only when there is more
              // than one unit of a product that has modifier groups.
              if (_canCustomizeEachUnit) ...[
                _buildCustomizeEachToggle(),
                if (_isCustomizingEachUnit) ...[
                  const SizedBox(height: PosTheme.spacingSm),
                  _buildUnitSelector(),
                ],
                const SizedBox(height: PosTheme.spacingSm),
              ],
              for (final group in product.modifierGroups) ...[
                _GroupHeader(
                  title: group.localizedName(lang),
                  isRequired: group.isRequired,
                  showError: _showValidation &&
                      group.isRequired &&
                      (activeSelections[group.id]?.isEmpty ?? true),
                ),
                for (final option in group.options)
                  group.multiSelect
                      ? CheckboxListTile(
                          contentPadding: EdgeInsets.zero,
                          dense: true,
                          value: activeSelections[group.id]?.contains(option.id) ??
                              false,
                          onChanged: (v) => _toggleMultiSelect(
                              group.id, option.id, v ?? false),
                          title: Text(option.localizedName(lang)),
                          secondary: option.priceDelta != 0
                              ? Text('+${formatAmount(option.priceDelta, cur)}')
                              : null,
                        )
                      : RadioListTile<int>(
                          contentPadding: EdgeInsets.zero,
                          dense: true,
                          value: option.id,
                          groupValue: activeSelections[group.id]?.isNotEmpty ==
                                  true
                              ? activeSelections[group.id]!.first
                              : null,
                          onChanged: (v) =>
                              _toggleSingleSelect(group.id, option.id),
                          title: Text(option.localizedName(lang)),
                          secondary: option.priceDelta != 0
                              ? Text('+${formatAmount(option.priceDelta, cur)}')
                              : null,
                        ),
                const SizedBox(height: PosTheme.spacingSm),
              ],
              Row(
                children: [
                  Text(l10n.modifierSheetQuantity),
                  const Spacer(),
                  IconButton(
                    icon: const Icon(Icons.remove_circle_outline),
                    onPressed: _qty > 1 ? _decreaseQty : null,
                  ),
                  Text('$_qty', style: const TextStyle(fontSize: 16)),
                  IconButton(
                    icon: const Icon(Icons.add_circle_outline),
                    onPressed: _increaseQty,
                  ),
                ],
              ),
              TextField(
                controller: _noteCtl,
                decoration: InputDecoration(
                  labelText: l10n.cartItemsListNoteLabel,
                  hintText: l10n.modifierSheetNoteHint,
                ),
              ),
              const SizedBox(height: PosTheme.spacingMd),
              if (_showValidation && !_isValid)
                Padding(
                  padding: const EdgeInsets.only(bottom: PosTheme.spacingSm),
                  child: Text(
                    l10n.modifierSheetValidationError,
                    style: TextStyle(color: PosTheme.errorRed),
                  ),
                ),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Text(l10n.modifierSheetLineTotal,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style:
                            TextStyle(color: PosTheme.textSecondaryOf(context))),
                  ),
                  const SizedBox(width: PosTheme.spacingSm),
                  Flexible(
                    child: Text(formatAmount(lineTotal, cur),
                        textAlign: TextAlign.end,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            fontSize: 20, fontWeight: FontWeight.w800)),
                  ),
                ],
              ),
              const SizedBox(height: PosTheme.spacingMd),
              SizedBox(
                width: double.infinity,
                height: 52,
                child: ElevatedButton.icon(
                  icon: const Icon(Icons.add_shopping_cart, size: 20),
                  label: Text(widget.initialItem != null
                      ? l10n.modifierSheetUpdate
                      : '${l10n.commonAdd} $_qty'),
                  onPressed: _submitting ? null : _confirm,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: PosTheme.primaryGreen,
                    foregroundColor: Colors.white,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// "Apply to all" / "Customize each" — only rendered when
  /// [_canCustomizeEachUnit] is true (quantity > 1 and this product has
  /// modifier groups).
  Widget _buildCustomizeEachToggle() {
    final l10n = context.l10n;
    return SizedBox(
      width: double.infinity,
      child: SegmentedButton<bool>(
        segments: [
          ButtonSegment(value: false, label: Text(l10n.modifierSheetApplyToAll)),
          ButtonSegment(
            value: true,
            label: Text(l10n.modifierSheetCustomizeEach),
          ),
        ],
        selected: {_customizeEachUnit},
        showSelectedIcon: false,
        onSelectionChanged: (selection) {
          setState(() {
            _customizeEachUnit = selection.first;
            if (_customizeEachUnit) _ensurePerUnitSelectionsSize();
          });
        },
      ),
    );
  }

  /// One chip per unit ("Unit 1", "Unit 2", ...) while
  /// [_isCustomizingEachUnit] — tapping switches which unit's modifier groups
  /// are shown/edited below. Each chip's label includes that unit's current
  /// selection summary (via [_shortSummaryFor]) once it has one, so every
  /// unit's choice stays visible without tapping through all of them.
  Widget _buildUnitSelector() {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: List.generate(_perUnitSelections.length, (index) {
        final summary = _shortSummaryFor(_perUnitSelections[index]);
        final unitLabel = context.l10n.modifierSheetUnitNumber(index + 1);
        return ChoiceChip(
          label: Text(
            summary.isEmpty ? unitLabel : '$unitLabel · $summary',
            style: const TextStyle(fontSize: 13),
          ),
          selected: _activeUnitIndex == index,
          onSelected: (_) => setState(() => _activeUnitIndex = index),
        );
      }),
    );
  }
}

class _GroupHeader extends StatelessWidget {
  const _GroupHeader(
      {required this.title, required this.isRequired, required this.showError});

  final String title;
  final bool isRequired;
  final bool showError;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: PosTheme.spacingSm),
      child: Row(
        children: [
          Flexible(
            child: Text(title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                    fontWeight: FontWeight.w700, fontSize: 15)),
          ),
          if (isRequired) ...[
            const SizedBox(width: 6),
            Text('*',
                style: TextStyle(
                    color: showError
                        ? PosTheme.errorRed
                        : PosTheme.textHintOf(context),
                    fontWeight: FontWeight.w700)),
          ],
        ],
      ),
    );
  }
}
