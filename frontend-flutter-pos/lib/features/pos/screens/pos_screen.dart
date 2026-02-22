import 'package:flutter/foundation.dart' hide Category;
import 'package:flutter/material.dart';
import 'package:flutter_barcode_scanner/flutter_barcode_scanner.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'debug_settings_screen.dart';

import '../providers/cart_provider.dart';
import '../providers/held_ticket_provider.dart';
import '../providers/product_provider.dart';
import '../models/product_models.dart';
import '../models/cart_models.dart';
import '../widgets/product_grid.dart';
import '../widgets/cart_panel.dart';
import '../widgets/table_selector.dart';
import '../widgets/status_bar.dart';
import '../widgets/category_tabs.dart';
import '../providers/table_selection_provider.dart';
import '../providers/category_provider.dart';

// productsProvider is defined in providers/product_provider.dart and
// exposes AsyncValue<List<Product>>. Import it instead of redefining here.

/// A lightweight alias for the Riverpod `read` function signature. Using our
// own typedef avoids needing to import the upstream `Reader` alias which may not
// be exported by all packages.
typedef ReaderFn = T Function<T>(ProviderListenable<T> provider);

/// Helper used by both UI and tests: given a barcode, attempt to locate a product
/// and add a single-unit CartItem to the cart state. Accepts a ReaderFn so it can
/// be called from widgets (`ref.read`) or directly from a `ProviderContainer`.
void addProductToCartByBarcode(ReaderFn read, String barcode) {
  final productsState = read(productsProvider);
  final products = productsState.maybeWhen(
    data: (list) => list,
    orElse: () => <Product>[],
  );
  final prod = products.firstWhere(
    (p) => p.barcode == barcode,
    orElse: () => throw StateError('product not found'),
  );
  final id = DateTime.now().microsecondsSinceEpoch.toString();
  read(cartProvider.notifier).addItem(
    CartItem(
      id: id,
      product: prod,
      qty: 1,
      addedAt: DateTime.now().millisecondsSinceEpoch,
    ),
  );
}

/// Placeholder POS screen used as the app's home page.
///
/// Replace with the real point-of-sale implementation when available.
/// Main entry point for the POS UI.
class PosScreen extends ConsumerStatefulWidget {
  const PosScreen({super.key});

  @override
  ConsumerState<PosScreen> createState() => _PosScreenState();
}

class _PosScreenState extends ConsumerState<PosScreen> {
  final TextEditingController _searchCtl = TextEditingController();
  // Removed unused _search field
  int? _selectedCategory;

  @override
  void dispose() {
    _searchCtl.dispose();
    super.dispose();
  }

  void _applySearch() {
    final query = _searchCtl.text.trim();
    ref.read(productsProvider.notifier).searchProducts(query);
  }

  void _applyCategory(int? id) {
    _selectedCategory = id;
    ref.read(productsProvider.notifier).loadProducts(
          query: _searchCtl.text.trim().isEmpty ? null : _searchCtl.text.trim(),
          categoryId: id,
        );
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    // watch product state; load initially if not already
    final productsState = ref.watch(productsProvider);
    ref.listen<AsyncValue<List<Product>>>(productsProvider, (prev, next) {
      // nothing for now; could show snackbars on error
    });
    if (productsState is AsyncLoading) {
      // trigger load once
      ref.read(productsProvider.notifier).loadProducts();
    }

    final products = productsState.maybeWhen(
      data: (list) => list,
      orElse: () => <Product>[],
    );

    return Scaffold(
      appBar: AppBar(
        title: Consumer(
          builder: (context, ref, _) {
            final tbl = ref.watch(tableSelectionProvider);
            return Text(tbl == null
                ? 'Point of Sale'
                : 'Point of Sale - ${tbl.displayText}');
          },
        ),
        actions: [
          // when a table is selected provide a quick way to clear it
          Consumer(builder: (context, ref, _) {
            final tbl = ref.watch(tableSelectionProvider);
            if (tbl != null) {
              return IconButton(
                icon: const Icon(Icons.clear),
                tooltip: 'Clear table',
                onPressed: () {
                  ref.read(tableSelectionProvider.notifier).select(null);
                },
              );
            }
            return const SizedBox.shrink();
          }),
          if (kDebugMode)
            IconButton(
              icon: const Icon(Icons.settings),
              tooltip: 'Debug settings',
              onPressed: () {
                Navigator.of(context).push(MaterialPageRoute(
                    builder: (_) => const DebugSettingsScreen()));
              },
            ),
        ],
      ),
      body: Column(
        children: [
          // lightweight status bar inspired by Angular POS
          const PosStatusBar(
            shiftStatus: 'OPEN',
            staffName: 'Admin',
            online: true,
          ),
          Expanded(
            child: Row(
              children: [
                // left category column
                SizedBox(
                  width: 120,
                  child: Builder(builder: (context) {
                    final catState = ref.watch(categoriesProvider);
                    final apiCats = catState.maybeWhen(
                      data: (lst) => lst,
                      orElse: () => <Category>[],
                    );
                    final usedCats = apiCats.isNotEmpty
                        ? apiCats
                        : <Category>{
                            for (var p in products)
                              Category(
                                  id: p.categoryId, name: 'Cat ${p.categoryId}')
                          }.toList();
                    return CategoryTabs(
                      categories: usedCats,
                      selectedId: _selectedCategory,
                      onSelected: _applyCategory,
                      vertical: true,
                    );
                  }),
                ),
                // center panel: search + grid + action row
                Expanded(
                  flex: 3,
                  child: Column(
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 4),
                        child: Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _searchCtl,
                                decoration: const InputDecoration(
                                  prefixIcon: Icon(Icons.search),
                                  hintText: 'Search products...',
                                ),
                                onChanged: (v) => _applySearch(),
                              ),
                            ),
                            IconButton(
                              icon: const Icon(Icons.clear),
                              tooltip: 'Clear search',
                              onPressed: () {
                                _searchCtl.clear();
                                _applySearch();
                              },
                            ),
                          ],
                        ),
                      ),
                      Expanded(
                        child: ProductGrid(
                          products: products,
                          onProductTap: (prod) {
                            final id = DateTime.now()
                                .microsecondsSinceEpoch
                                .toString();
                            ref.read(cartProvider.notifier).addItem(CartItem(
                                  id: id,
                                  product: prod,
                                  qty: 1,
                                  addedAt:
                                      DateTime.now().millisecondsSinceEpoch,
                                ));
                          },
                          onProductLongPress: (prod) async {
                            final nameCtl =
                                TextEditingController(text: prod.nameEn);
                            final priceCtl = TextEditingController(
                                text: prod.price.toString());
                            final updated = await showDialog<Product?>(
                              context: context,
                              builder: (ctx) => AlertDialog(
                                title: const Text('Edit Product'),
                                content: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    TextField(
                                      controller: nameCtl,
                                      decoration: const InputDecoration(
                                          labelText: 'Name'),
                                    ),
                                    TextField(
                                      controller: priceCtl,
                                      decoration: const InputDecoration(
                                          labelText: 'Price'),
                                      keyboardType:
                                          const TextInputType.numberWithOptions(
                                              decimal: true),
                                    ),
                                  ],
                                ),
                                actions: [
                                  TextButton(
                                    onPressed: () => Navigator.of(ctx).pop(),
                                    child: const Text('Cancel'),
                                  ),
                                  ElevatedButton(
                                    onPressed: () {
                                      final name = nameCtl.text.trim();
                                      final price =
                                          double.tryParse(priceCtl.text) ?? 0;
                                      if (name.isNotEmpty) {
                                        Navigator.of(ctx).pop(
                                          prod.copyWith(
                                              nameEn: name, price: price),
                                        );
                                      }
                                    },
                                    child: const Text('Save'),
                                  ),
                                ],
                              ),
                            );
                            if (updated != null) {
                              await ref
                                  .read(productsProvider.notifier)
                                  .updateProduct(updated);
                            }
                          },
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.all(8.0),
                        child: Wrap(
                          alignment: WrapAlignment.center,
                          spacing: 8,
                          runSpacing: 8,
                          children: <Widget>[
                            ElevatedButton(
                              onPressed: () async {
                                // launch barcode scanner
                                try {
                                  final String code =
                                      await FlutterBarcodeScanner.scanBarcode(
                                          '#ff6666',
                                          'Cancel',
                                          true,
                                          ScanMode.BARCODE);
                                  if (code != '-1') {
                                    // try to add matching product to cart
                                    try {
                                      addProductToCartByBarcode(ref.read, code);
                                      ScaffoldMessenger.of(context)
                                          .showSnackBar(
                                        SnackBar(
                                            content:
                                                Text('Added barcode $code')),
                                      );
                                    } catch (e) {
                                      ScaffoldMessenger.of(context)
                                          .showSnackBar(
                                        SnackBar(
                                            content:
                                                Text('No product for $code')),
                                      );
                                    }
                                  }
                                } catch (e) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(content: Text('Scan failed: $e')),
                                  );
                                }
                              },
                              child: const Text('Scan Barcode'),
                            ),
                            IconButton(
                              key: const Key('simulate_scan'),
                              icon: const Icon(Icons.bug_report),
                              tooltip: 'Simulate scan',
                              onPressed: products.isEmpty
                                  ? null
                                  : () {
                                      final code = products.first.barcode;
                                      addProductToCartByBarcode(ref.read, code);
                                      ScaffoldMessenger.of(context)
                                          .showSnackBar(
                                        SnackBar(
                                            content:
                                                Text('Simulated scan $code')),
                                      );
                                    },
                            ),
                            const SizedBox(width: 16),
                            Consumer(builder: (context, ref, _) {
                              return SingleChildScrollView(
                                scrollDirection: Axis.horizontal,
                                child: Row(
                                  children: [
                                    ElevatedButton(
                                      onPressed: () async {
                                        try {
                                          final items =
                                              ref.read(cartProvider).items;
                                          await ref
                                              .read(heldTicketProvider.notifier)
                                              .holdCurrentCart(items);
                                          await ref
                                              .read(cartProvider.notifier)
                                              .clear();
                                          ScaffoldMessenger.of(context)
                                              .showSnackBar(
                                            const SnackBar(
                                                content: Text('Order held')),
                                          );
                                        } catch (e) {
                                          ScaffoldMessenger.of(context)
                                              .showSnackBar(
                                            SnackBar(
                                                content:
                                                    Text('Hold failed: $e')),
                                          );
                                        }
                                      },
                                      child: const Text('Hold Order'),
                                    ),
                                    const SizedBox(width: 8),
                                    ElevatedButton(
                                      onPressed: () {
                                        showDialog(
                                          context: context,
                                          builder: (context) =>
                                              const TableSelector(),
                                        ).then((_) {
                                          final tbl =
                                              ref.read(tableSelectionProvider);
                                          if (tbl != null) {
                                            ScaffoldMessenger.of(context)
                                                .showSnackBar(
                                              SnackBar(
                                                content: Text(
                                                    'Table: ${tbl.displayText}'),
                                              ),
                                            );
                                          }
                                        });
                                      },
                                      key: const Key('select_table_button'),
                                      child: const Text('Select Table'),
                                    ),
                                    const SizedBox(width: 8),
                                    ElevatedButton(
                                      onPressed: () async {
                                        await ref
                                            .read(heldTicketProvider.notifier)
                                            .loadHeldTickets();
                                        await showDialog(
                                          context: context,
                                          builder: (context) {
                                            final state =
                                                ref.watch(heldTicketProvider);
                                            if (state.loading) {
                                              return const Center(
                                                child:
                                                    CircularProgressIndicator(),
                                              );
                                            }
                                            if (state.error != null) {
                                              return AlertDialog(
                                                title: const Text('Error'),
                                                content: Text(state.error!),
                                                actions: [
                                                  TextButton(
                                                    onPressed: () =>
                                                        Navigator.of(context)
                                                            .pop(),
                                                    child: const Text('Close'),
                                                  ),
                                                ],
                                              );
                                            }
                                            return AlertDialog(
                                              title: const Text('Held Tickets'),
                                              content: SizedBox(
                                                width: double.maxFinite,
                                                child: ListView.builder(
                                                  shrinkWrap: true,
                                                  itemCount:
                                                      state.tickets.length,
                                                  itemBuilder: (context, i) {
                                                    final ticket =
                                                        state.tickets[i];
                                                    return ListTile(
                                                      title: Text(
                                                          'Ticket ${ticket.id}'),
                                                      subtitle: Column(
                                                        crossAxisAlignment:
                                                            CrossAxisAlignment
                                                                .start,
                                                        children: [
                                                          Text(
                                                              'items: ${ticket.cartItems?.length ?? 0}'),
                                                          if (ticket.table !=
                                                              null)
                                                            Text(ticket.table!
                                                                .displayText),
                                                        ],
                                                      ),
                                                      onTap: () {
                                                        ref
                                                            .read(
                                                                heldTicketProvider
                                                                    .notifier)
                                                            .restoreTicket(
                                                                ticket);
                                                        Navigator.of(context)
                                                            .pop();
                                                        ScaffoldMessenger.of(
                                                                context)
                                                            .showSnackBar(
                                                          const SnackBar(
                                                              content: Text(
                                                                  'Ticket restored')),
                                                        );
                                                      },
                                                    );
                                                  },
                                                ),
                                              ),
                                              actions: [
                                                TextButton(
                                                  onPressed: () =>
                                                      Navigator.of(context)
                                                          .pop(),
                                                  child: const Text('Close'),
                                                ),
                                              ],
                                            );
                                          },
                                        );
                                      },
                                      key: const Key('open_held_inline'),
                                      child: const Text('Open Held Tickets'),
                                    ),
                                  ],
                                ),
                              );
                            }),
                            SizedBox(
                              width: 200,
                              child: const CartPanel(),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
