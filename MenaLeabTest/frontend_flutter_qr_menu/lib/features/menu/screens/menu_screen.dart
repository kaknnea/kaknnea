import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/providers/cart_provider.dart';
import '../../../core/providers/catalog_events_provider.dart';
import '../../../core/providers/catalog_provider.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/providers/table_session_provider.dart';
import '../../../core/utils/money_formatter.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../../product/widgets/product_detail_sheet.dart';
import '../../table/widgets/status_message_view.dart';
import '../../table/widgets/table_header.dart';
import '../widgets/cart_bottom_bar.dart';
import '../widgets/category_chips.dart';
import '../widgets/product_card.dart';

/// `/table/:token/menu` — table header, search, category chips, product
/// grid, and a bottom cart bar. The main hub screen of the app.
class MenuScreen extends ConsumerStatefulWidget {
  const MenuScreen({super.key, required this.token});

  final String token;

  @override
  ConsumerState<MenuScreen> createState() => _MenuScreenState();
}

class _MenuScreenState extends ConsumerState<MenuScreen> {
  final _searchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(cartProvider.notifier).bindTable(widget.token);
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final session = ref.watch(tableSessionProvider);
    final info = session.info;

    if (info == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    final formatter = MoneyFormatter(
      currencyCode: info.currencyCode,
      currencySymbol: info.currencySymbol,
    );
    final catalogAsync = ref.watch(catalogProvider);
    final cart = ref.watch(cartProvider);
    // Keeps the /ws/catalog connection alive for as long as this screen is
    // mounted — connect/disconnect itself is driven by table-session
    // status inside the provider (see catalog_events_provider.dart), not
    // by this watch.
    ref.watch(catalogEventsProvider);
    final isKhmer = ref.watch(appLanguageProvider).isKhmer;

    return Scaffold(
      appBar: TableHeader(info: info),
      body: SafeArea(
        top: false,
        child: catalogAsync.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (error, stackTrace) => StatusMessageView(
            icon: Icons.wifi_off,
            title: l10n.tableNetworkErrorTitle,
            subtitle: l10n.errorNetwork,
            onRetry: () => ref.invalidate(catalogProvider),
            retryLabel: l10n.commonRetry,
          ),
          data: (catalog) {
            final products = ref.watch(filteredProductsProvider);
            return Column(
              children: [
                if (!info.canOrder)
                  Container(
                    width: double.infinity,
                    color: theme.colorScheme.errorContainer,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 10,
                    ),
                    child: Text(
                      l10n.tableCannotOrderBanner,
                      style: TextStyle(
                        color: theme.colorScheme.onErrorContainer,
                      ),
                    ),
                  ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                  child: SizedBox(
                    height: 46,
                    child: TextField(
                      controller: _searchController,
                      onChanged: (value) =>
                          ref.read(menuSearchQueryProvider.notifier).state =
                              value,
                      decoration: InputDecoration(
                        hintText: l10n.menuSearchHint,
                        prefixIcon: const Icon(Icons.search),
                        filled: true,
                        fillColor: theme.colorScheme.surfaceContainerHighest,
                        contentPadding: EdgeInsets.zero,
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide.none,
                        ),
                      ),
                    ),
                  ),
                ),
                if (catalog.categories.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: CategoryChips(categories: catalog.categories),
                  ),
                Expanded(
                  child: products.isEmpty
                      ? Center(
                          child: Padding(
                            padding: const EdgeInsets.all(24),
                            child: Text(
                              catalog.products.isEmpty
                                  ? l10n.menuEmpty
                                  : l10n.menuNoResults,
                              textAlign: TextAlign.center,
                              style: theme.textTheme.bodyMedium?.copyWith(
                                color: theme.colorScheme.onSurfaceVariant,
                              ),
                            ),
                          ),
                        )
                      : GridView.builder(
                          padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                          gridDelegate:
                              const SliverGridDelegateWithMaxCrossAxisExtent(
                                maxCrossAxisExtent: 200,
                                mainAxisExtent: 210,
                                crossAxisSpacing: 12,
                                mainAxisSpacing: 12,
                              ),
                          itemCount: products.length,
                          itemBuilder: (context, index) {
                            final product = products[index];
                            final cartQty = cart.items
                                .where((i) => i.product.id == product.id)
                                .fold(0, (sum, i) => sum + i.quantity);
                            return ProductCard(
                              product: product,
                              name: product.nameFor(isKhmer: isKhmer),
                              formatter: formatter,
                              cartQty: cartQty,
                              onTap: () => showProductDetailSheet(
                                context,
                                product: product,
                                formatter: formatter,
                              ),
                            );
                          },
                        ),
                ),
              ],
            );
          },
        ),
      ),
      bottomNavigationBar: cart.isEmpty
          ? null
          : CartBottomBar(
              itemCount: cart.itemCount,
              subtotal: cart.subtotal,
              formatter: formatter,
              onViewCart: () => context.go('/table/${widget.token}/cart'),
            ),
    );
  }
}
