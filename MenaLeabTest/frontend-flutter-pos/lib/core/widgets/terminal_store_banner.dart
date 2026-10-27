import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/terminal_store_guard_provider.dart';
import '../utils/l10n_extensions.dart';

/// "Terminal is bound to [Store A]. Cannot process checkout for [Store B]." - shown while the selected store differs from the
/// store of the register this terminal is bound to (see [terminalStoreMismatchProvider]). Draws nothing otherwise.
class TerminalStoreBanner extends ConsumerWidget {
  const TerminalStoreBanner({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mismatch = ref.watch(terminalStoreMismatchProvider);
    if (mismatch == null) return const SizedBox.shrink();
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: scheme.errorContainer,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Row(
          children: [
            Icon(Icons.link_off, size: 20, color: scheme.onErrorContainer),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                context.l10n.terminalStoreMismatch(mismatch.terminalStoreName, mismatch.activeStoreName),
                key: const ValueKey('terminal-store-banner'),
                style: TextStyle(color: scheme.onErrorContainer, fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
