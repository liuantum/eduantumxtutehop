import 'package:flutter/material.dart';
import '../../core/auth_state.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../booking_detail_screen.dart';
import '../community_screen.dart';
import '../notifications_screen.dart';
import '../support_screen.dart';
import 'children_screen.dart';

class ParentHomeScreen extends StatefulWidget {
  final AuthState auth;
  final void Function(int) onTab;

  const ParentHomeScreen({super.key, required this.auth, required this.onTab});

  @override
  State<ParentHomeScreen> createState() => _ParentHomeScreenState();
}

class _ParentHomeScreenState extends State<ParentHomeScreen> {
  List<Map<String, dynamic>> _bookings = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await widget.auth.api.get('/bookings');
      await widget.auth.refreshMe();
      setState(() => _bookings = List<Map<String, dynamic>>.from(res['items'] ?? []));
    } catch (_) {
      // Ignore transient errors
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final activeCount = _bookings.where((b) => b['status'] == 'accepted' || b['status'] == 'requested').length;

    return Scaffold(
      appBar: AppBar(
        title: Text('Hi, ${widget.auth.name.split(' ').first}'),
        actions: [
          IconButton(
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => NotificationsScreen(auth: widget.auth))),
            icon: const Icon(Icons.notifications_outlined),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Expanded(child: StatCard(label: 'Wallet balance', value: formatRs(widget.auth.walletBalance), icon: Icons.account_balance_wallet_outlined)),
                const SizedBox(width: 12),
                Expanded(child: StatCard(label: 'Active classes', value: '$activeCount', icon: Icons.school_outlined)),
              ],
            ),
            const SizedBox(height: 16),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                ActionChip(
                  avatar: const Icon(Icons.search, size: 18),
                  label: const Text('Find tutors'),
                  onPressed: () => widget.onTab(1),
                ),
                ActionChip(
                  avatar: const Icon(Icons.child_care, size: 18),
                  label: const Text('My children'),
                  onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ChildrenScreen(auth: widget.auth))),
                ),
                ActionChip(
                  avatar: const Icon(Icons.groups_outlined, size: 18),
                  label: const Text('Community'),
                  onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => CommunityScreen(auth: widget.auth))),
                ),
                ActionChip(
                  avatar: const Icon(Icons.sos, size: 18, color: AppColors.bad),
                  label: const Text('Help & SOS'),
                  onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => SupportScreen(auth: widget.auth))),
                ),
              ],
            ),
            const SizedBox(height: 20),
            SectionHeader('Recent bookings', actionLabel: 'See all', onAction: () => widget.onTab(2)),
            const SizedBox(height: 8),
            if (_loading)
              const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()))
            else if (_bookings.isEmpty)
              const EmptyState(icon: Icons.school_outlined, title: 'No bookings yet', subtitle: 'Tap Find tutors to book your first class.')
            else
              ..._bookings.take(5).map((b) => Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Card(
                      child: ListTile(
                        title: Text('${b['tutor_name'] ?? 'Tutor'} · ${widget.auth.categoryName(b['category']?.toString() ?? '')}', style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text('${b['mode'] ?? ''} · ${formatRs(b['total_amount'] ?? 0)}'),
                        trailing: StatusBadge(b['status']?.toString() ?? ''),
                        onTap: () => Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => BookingDetailScreen(auth: widget.auth, bookingId: (b['id'] as num).toInt())),
                        ).then((_) => _load()),
                      ),
                    ),
                  )),
          ],
        ),
      ),
    );
  }
}
