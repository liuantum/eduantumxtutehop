import 'package:flutter/material.dart';
import '../../core/auth_state.dart';
import '../account_screen.dart';
import '../support_screen.dart';
import '../wallet_screen.dart';
import 'tutor_bookings_screen.dart';
import 'tutor_earnings_screen.dart';
import 'tutor_home_screen.dart';
import 'tutor_leave_screen.dart';
import 'tutor_profile_screen.dart';

class TutorShell extends StatefulWidget {
  final AuthState auth;

  const TutorShell({super.key, required this.auth});

  @override
  State<TutorShell> createState() => _TutorShellState();
}

class _TutorShellState extends State<TutorShell> {
  int _index = 0;

  void _openMoreMenu() {
    showModalBottomSheet(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.event_busy_outlined),
              title: const Text('Leave days & holidays'),
              onTap: () {
                Navigator.pop(ctx);
                Navigator.push(context, MaterialPageRoute(builder: (_) => TutorLeaveScreen(auth: widget.auth)));
              },
            ),
            ListTile(
              leading: const Icon(Icons.account_balance_wallet_outlined),
              title: const Text('Wallet'),
              onTap: () {
                Navigator.pop(ctx);
                Navigator.push(context, MaterialPageRoute(builder: (_) => WalletScreen(auth: widget.auth)));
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
      TutorHomeScreen(auth: widget.auth, onTab: (i) => setState(() => _index = i)),
      TutorBookingsScreen(auth: widget.auth),
      TutorEarningsScreen(auth: widget.auth),
      TutorProfileScreen(auth: widget.auth),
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
          NavigationDestination(icon: Icon(Icons.calendar_today_outlined), selectedIcon: Icon(Icons.calendar_today), label: 'Classes'),
          NavigationDestination(icon: Icon(Icons.payments_outlined), selectedIcon: Icon(Icons.payments), label: 'Earnings'),
          NavigationDestination(icon: Icon(Icons.badge_outlined), selectedIcon: Icon(Icons.badge), label: 'Profile'),
          NavigationDestination(icon: Icon(Icons.menu), label: 'More'),
        ],
      ),
    );
  }
}
