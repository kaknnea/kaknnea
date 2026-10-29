import 'package:flutter/material.dart';

import '../../core/auth/auth_service.dart';

/// The back-office landing page. A placeholder until the dashboard and the management pages are ported from the retired Angular panel.
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key, required this.user, required this.onSignOut});

  final AdminUser user;
  final VoidCallback onSignOut;

  @override
  Widget build(final BuildContext context) => Scaffold(
        appBar: AppBar(
          title: const Text('KAKNNEA Admin'),
          actions: [
            TextButton.icon(
              key: const ValueKey('sign-out'),
              onPressed: onSignOut,
              icon: const Icon(Icons.logout),
              label: const Text('Sign out'),
            ),
          ],
        ),
        body: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Signed in as ${user.fullName.isEmpty ? user.email : user.fullName}',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 8),
              Text('Roles: ${user.roles.join(', ')}'),
              Text('${user.permissions.length} permissions'),
            ],
          ),
        ),
      );
}
