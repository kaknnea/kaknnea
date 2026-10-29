import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/session_provider.dart';
import 'nav_registry.dart';

/// The page the shell shows (a [NavRegistry] route). It starts on the user's landing page and starts over for each signed-in user.
final StateProvider<String?> currentRouteProvider = StateProvider<String?>(
  (ref) => NavRegistry.landingFor(ref.watch(currentUserProvider)),
);
