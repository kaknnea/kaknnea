import 'package:flutter/material.dart';

import 'core/auth/auth_service.dart';
import 'features/auth/login_screen.dart';
import 'features/home/home_screen.dart';

void main() => runApp(AdminPanelApp(auth: AuthService()));

/// KAKNNEA back-office admin panel (Flutter Web), the successor of the retired Angular panel.
class AdminPanelApp extends StatefulWidget {
  const AdminPanelApp({super.key, required this.auth});

  final AuthService auth;

  @override
  State<AdminPanelApp> createState() => _AdminPanelAppState();
}

class _AdminPanelAppState extends State<AdminPanelApp> {
  AdminUser? _user;

  @override
  void initState() {
    super.initState();
    _user = widget.auth.currentUser;
  }

  @override
  Widget build(final BuildContext context) => MaterialApp(
        title: 'KAKNNEA Admin',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Colors.indigo)),
        home: _user == null
            ? LoginScreen(auth: widget.auth, onSignedIn: (user) => setState(() => _user = user))
            : HomeScreen(
                user: _user!,
                onSignOut: () {
                  widget.auth.logout();
                  setState(() => _user = null);
                },
              ),
      );
}
