import 'package:flutter/material.dart';

import '_pos_drawer.dart';

/// Tells the drawer which page the [DrawerShell] is showing and lets it swap
/// that page.
class DrawerShellScope extends InheritedWidget {
  const DrawerShellScope({
    super.key,
    required this.route,
    required this.show,
    required super.child,
  });

  /// Route of the page currently shown, e.g. `/report-sales-summary`.
  final String route;
  final void Function(String route) show;

  /// Subscribes [context] to route changes, so tiles re-highlight at once.
  static DrawerShellScope? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<DrawerShellScope>();

  @override
  bool updateShouldNotify(DrawerShellScope oldWidget) =>
      route != oldWidget.route;
}

/// Shared so expanded menu sections (Reports, Items…) survive page changes.
final PageStorageBucket drawerStorageBucket = PageStorageBucket();

/// Hosts the pages opened from the navigation drawer. The drawer overlays the
/// page and stays open while the user picks entries — each pick swaps the page
/// behind it, so people can browse the menu without it closing — until they
/// tap outside it. The menu icon (drawn over the app bar's back arrow — every
/// screen shares one AppBarTheme, so no screen is edited) or a left-edge
/// swipe brings it back.
///
/// The drawer is drawn here rather than via [Scaffold.drawer] because it must
/// start already open: the shell is pushed while the POS screen's own drawer
/// is open, and a drawer that closed and reopened would flicker.
class DrawerShell extends StatefulWidget {
  const DrawerShell({
    super.key,
    required this.initialRoute,
    required this.routes,
  });

  final String initialRoute;
  final Map<String, WidgetBuilder> routes;

  @override
  State<DrawerShell> createState() => _DrawerShellState();
}

class _DrawerShellState extends State<DrawerShell>
    with SingleTickerProviderStateMixin {
  static const double _drawerWidth = 304;

  late final AnimationController _open = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 250),
    value: 1,
  );
  late String _route = widget.initialRoute;

  @override
  void dispose() {
    _open.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bar = Theme.of(context).appBarTheme;
    return DrawerShellScope(
      route: _route,
      show: (route) {
        if (widget.routes.containsKey(route)) setState(() => _route = route);
      },
      child: Scaffold(
        // expand: with only positioned children a Stack shrinks to 0x0 under
        // the Scaffold's loose body constraints, which blanks the whole page.
        body: Stack(
          fit: StackFit.expand,
          children: [
            Positioned.fill(
              child: KeyedSubtree(
                key: ValueKey(_route),
                child: Builder(builder: widget.routes[_route]!),
              ),
            ),
            Positioned(
              top: MediaQuery.paddingOf(context).top,
              left: 0,
              width: kToolbarHeight,
              height: kToolbarHeight,
              child: Material(
                color: bar.backgroundColor ??
                    Theme.of(context).colorScheme.primary,
                child: IconButton(
                  tooltip:
                      MaterialLocalizations.of(context).openAppDrawerTooltip,
                  icon: const Icon(Icons.menu),
                  color: bar.foregroundColor ?? Colors.white,
                  onPressed: _open.forward,
                ),
              ),
            ),
            // Left-edge swipe opens the drawer.
            Positioned(
              left: 0,
              top: 0,
              bottom: 0,
              width: 24,
              child: GestureDetector(
                behavior: HitTestBehavior.translucent,
                onHorizontalDragUpdate: (d) {
                  if (d.delta.dx > 0) _open.forward();
                },
              ),
            ),
            AnimatedBuilder(
              animation: _open,
              builder: (context, _) {
                if (_open.isDismissed) return const SizedBox.shrink();
                return Stack(
                  children: [
                    Positioned.fill(
                      child: GestureDetector(
                        onTap: _open.reverse,
                        child: ColoredBox(
                          color: Colors.black.withValues(
                            alpha: 0.54 * _open.value,
                          ),
                        ),
                      ),
                    ),
                    Positioned(
                      top: 0,
                      bottom: 0,
                      left: -_drawerWidth * (1 - _open.value),
                      width: _drawerWidth,
                      child: const PosDrawer(),
                    ),
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}
