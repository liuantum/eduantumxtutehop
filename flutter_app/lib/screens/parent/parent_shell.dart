import 'package:flutter/material.dart';
import '../../core/auth_state.dart';
import '../account_screen.dart';
import '../community_screen.dart';
import '../support_screen.dart';
import '../wallet_screen.dart';
import 'children_screen.dart';
import 'find_tutors_screen.dart';
import 'parent_bookings_screen.dart';
import 'parent_home_screen.dart';

class ParentShell extends StatefulWidget {
  final AuthState auth;

  const ParentShell({super.key, required this.auth});

  @override
  State<ParentShell> createState() => _ParentShellState();
}

class _ParentShellState extends State<ParentShell> {
  int _index = 0;

  void _openMoreMenu() {
    showModalBottomSheet(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.child_care),
              title: const Text('My children'),
              onTap: () {
                Navigator.pop(ctx);
                Navigator.push(context, MaterialPageRoute(builder: (_) => ChildrenScreen(auth: widget.auth)));
              },
            ),
            ListTile(
              leading: const Icon(Icons.groups_outlined),
              title: const Text('Community groups'),
              onTap: () {
                Navigator.pop(ctx);
                Navigator.push(context, MaterialPageRoute(builder: (_) => CommunityScreen(auth: widget.auth)));
              },
            ),
            ListTile(
              leading: const Icon(Icons.support_agent),
              title: const Text('Help & SOS'),
              onTap: () {
                Navigator.pop(ctx);
                Navigator.push(context, MaterialPageRoute(builder: (_) => SupportScreen(auth: widget.auth)));
              },
            ),
            ListTile(
              leading: const Icon(Icons.person_outline),
              title: const Text('Account'),
              onTap: () {
                Navigator.pop(ctx);
                Navigator.push(context, MaterialPageRoute(builder: (_) => AccountScreen(auth: widget.auth)));
              },
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      ParentHomeScreen(auth: widget.auth, onTab: (i) => setState(() => _index = i)),
      FindTutorsScreen(auth: widget.auth),
      ParentBookingsScreen(auth: widget.auth),
      WalletScreen(auth: widget.auth),
    ];

    return Scaffold(
      body: pages[_index],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) {
          if (i == 4) {
            _openMoreMenu();
          } else {
            setState(() => _index = i);
          }
        },
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.search), label: 'Explore'),
          NavigationDestination(icon: Icon(Icons.calendar_today_outlined), selectedIcon: Icon(Icons.calendar_today), label: 'Classes'),
          NavigationDestination(icon: Icon(Icons.account_balance_wallet_outlined), selectedIcon: Icon(Icons.account_balance_wallet), label: 'Wallet'),
          NavigationDestination(icon: Icon(Icons.menu), label: 'More'),
        ],
      ),
    );
  }
}
