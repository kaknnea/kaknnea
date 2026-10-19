import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/providers/device_register_provider.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../providers/inventory_store_provider.dart';

/// Shows an inventory screen's content only once this device's store is known.
///
/// While the device context loads it shows a spinner; with no register it explains what to do; if loading failed it
/// offers a retry. In none of those states is [builder] built - so no inventory request is made and no data from a
/// previous store stays visible. When the store becomes ready (or changes) [onStoreReady] runs once, after the frame,
/// so the screen can load its data for exactly that store.
class InventoryStoreGate extends ConsumerStatefulWidget {
  const InventoryStoreGate({super.key, required this.builder, this.onStoreReady});

  final Widget Function(BuildContext context, InventoryStoreReady store) builder;
  final VoidCallback? onStoreReady;

  @override
  ConsumerState<InventoryStoreGate> createState() => _InventoryStoreGateState();
}

class _InventoryStoreGateState extends ConsumerState<InventoryStoreGate> {
  int? _notifiedFor;

  @override
  Widget build(BuildContext context) {
    final store = ref.watch(inventoryStoreProvider);
    if (store is InventoryStoreReady) {
      if (_notifiedFor != store.storeId) {
        _notifiedFor = store.storeId;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted && _notifiedFor == store.storeId) widget.onStoreReady?.call();
        });
      }
      return Column(
        children: [
          if (store.storeName != null && store.storeName!.trim().isNotEmpty)
            Container(
              width: double.infinity,
              color: Colors.black.withValues(alpha: 0.04),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              child: Text(
                context.l10n.inventoryStoreBanner(store.storeName!),
                style: const TextStyle(fontSize: 12, color: Colors.black54),
              ),
            ),
          Expanded(child: widget.builder(context, store)),
        ],
      );
    }
    _notifiedFor = null; // when the store is back, load again
    if (store is InventoryStoreLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    final failed = store is InventoryStoreFailed;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(failed ? Icons.error_outline : Icons.store_mall_directory_outlined,
                size: 44, color: Colors.black38),
            const SizedBox(height: 12),
            Text(
              failed ? context.l10n.inventoryStoreErrorTitle : context.l10n.inventoryStoreUnboundTitle,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 8),
            Text(
              store is InventoryStoreFailed ? '${store.error}' : context.l10n.inventoryStoreUnboundMessage,
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.black54),
            ),
            const SizedBox(height: 16),
            OutlinedButton(
              onPressed: () => ref.read(deviceRegisterProvider.notifier).refresh(),
              child: Text(context.l10n.commonRetry),
            ),
          ],
        ),
      ),
    );
  }
}
