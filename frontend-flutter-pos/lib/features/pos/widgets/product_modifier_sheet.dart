import 'package:flutter/material.dart';

import '../../../core/config/pos_theme.dart';
import '../models/cart_models.dart';
import '../models/product_models.dart';
import 'qty_stepper.dart';

/// Loyverse-style bottom sheet for customizing a product before adding to cart.
/// Shows product details, quantity stepper, and note field.
class ProductModifierSheet extends StatefulWidget {
  final Product product;

  const ProductModifierSheet({super.key, required this.product});

  @override
  State<ProductModifierSheet> createState() => _ProductModifierSheetState();
}

class _ProductModifierSheetState extends State<ProductModifierSheet> {
  int _qty = 1;
  final TextEditingController _noteCtl = TextEditingController();

  @override
  void dispose() {
    _noteCtl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final product = widget.product;
    final lineTotal = product.price * _qty;

    return Container(
      padding: EdgeInsets.only(
        bottom: MediaQuery.of(context).viewInsets.bottom,
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 20, 24, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // ── Header ──
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 64,
                  height: 64,
                  decoration: BoxDecoration(
                    color: PosTheme.primaryGreenLight,
                    borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  ),
                  child: product.imageUrl != null
                      ? ClipRRect(
                          borderRadius:
                              BorderRadius.circular(PosTheme.radiusMedium),
                          child: Image.network(
                            product.imageUrl!,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => const Icon(
                                Icons.inventory_2,
                                color: PosTheme.primaryGreen,
                                size: 28),
                          ),
                        )
                      : const Icon(Icons.inventory_2,
                          color: PosTheme.primaryGreen, size: 28),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        product.nameEn.isNotEmpty
                            ? product.nameEn
                            : product.nameKm,
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                          color: PosTheme.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '\$${product.price.toStringAsFixed(2)}',
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                          color: PosTheme.primaryGreen,
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
            const SizedBox(height: 20),

            // ── Quantity stepper ──
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Quantity',
                    style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 15,
                        color: PosTheme.textPrimary)),
                Row(
                  children: [
                    _qtyButton(Icons.remove, _qty > 1, () {
                      setState(() => _qty--);
                    }),
                    Container(
                      width: 48,
                      alignment: Alignment.center,
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Text('$_qty',
                          style: const TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 18)),
                    ),
                    _qtyButton(Icons.add, true, () {
                      setState(() => _qty++);
                    }),
                  ],
                ),
              ],
            ),
            const SizedBox(height: 16),

            // ── Note field ──
            TextField(
              controller: _noteCtl,
              decoration: InputDecoration(
                hintText: 'Add a note...',
                prefixIcon: const Icon(Icons.notes, size: 20),
                filled: true,
                fillColor: PosTheme.backgroundPage,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(vertical: 0),
                isDense: true,
              ),
              style: const TextStyle(fontSize: 14),
            ),
            const SizedBox(height: 20),

            // ── Line total + Add button ──
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Line Total',
                          style: TextStyle(
                              fontSize: 12, color: PosTheme.textSecondary)),
                      Text('\$${lineTotal.toStringAsFixed(2)}',
                          style: const TextStyle(
                              fontSize: 22,
                              fontWeight: FontWeight.w800,
                              color: PosTheme.textPrimary)),
                    ],
                  ),
                ),
                SizedBox(
                  height: 52,
                  child: ElevatedButton.icon(
                    icon: const Icon(Icons.add_shopping_cart, size: 20),
                    label: Text('Add $_qty',
                        style: const TextStyle(
                            fontWeight: FontWeight.w700, fontSize: 16)),
                    onPressed: () {
                      final cartItem = CartItem(
                        id: DateTime.now().microsecondsSinceEpoch.toString(),
                        product: product,
                        qty: _qty,
                        addedAt: DateTime.now().millisecondsSinceEpoch,
                        note: _noteCtl.text.trim().isEmpty
                            ? null
                            : _noteCtl.text.trim(),
                      );
                      Navigator.of(context).pop(cartItem);
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: PosTheme.primaryGreen,
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(
                        borderRadius:
                            BorderRadius.circular(PosTheme.radiusMedium),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _qtyButton(IconData icon, bool enabled, VoidCallback onTap) {
    return Material(
      color: enabled ? PosTheme.primaryGreenLight : Colors.grey.shade100,
      borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
      child: InkWell(
        onTap: enabled ? onTap : null,
        borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
        child: Container(
          width: 36,
          height: 36,
          alignment: Alignment.center,
          child: Icon(icon,
              size: 18,
              color: enabled ? PosTheme.primaryGreen : PosTheme.textHint),
        ),
      ),
    );
  }
}
