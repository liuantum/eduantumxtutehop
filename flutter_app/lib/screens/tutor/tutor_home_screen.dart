import 'package:flutter/material.dart';
import '../../core/auth_state.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../booking_detail_screen.dart';
import '../notifications_screen.dart';

class TutorHomeScreen extends StatefulWidget {
  final AuthState auth;
  final void Function(int) onTab;

  const TutorHomeScreen({super.key, required this.auth, required this.onTab});

  @override
  State<TutorHomeScreen> createState() => _TutorHomeScreenState();
}

class _TutorHomeScreenState extends State<TutorHomeScreen> {
  Map<String, dynamic>? _profile;
  List<Map<String, dynamic>> _bookings = [];
  List<Map<String, dynamic>> _agenda = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        widget.auth.api.get('/me/profile'),
        widget.auth.api.get('/bookings'),
        widget.auth.api.get('/tutor/agenda').catchError((_) => <String, dynamic>{'items': []}),
      ]);
      setState(() {
        _profile = results[0]['profile'] as Map<String, dynamic>?;
        _bookings = List<Map<String, dynamic>>.from(results[1]['items'] ?? []);
        _agenda = List<Map<String, dynamic>>.from(results[2]['items'] ?? []);
      });
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleOnline(bool value) async {
    try {
      await widget.auth.api.post('/me/availability', {'available': value});
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final available = _profile?['available'] == 1 || _profile?['available'] == true;
    final kyc = _profile?['kyc_status']?.toString() ?? 'not_submitted';
    final requests = _bookings.where((b) => b['status'] == 'requested').toList();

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
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Card(
                    child: SwitchListTile(
                      title: Text(available ? 'You are online' : 'You are offline', style: const TextStyle(fontWeight: FontWeight.w800)),
                      subtitle: Text('KYC status: ${titleStatus(kyc)}'),
                      value: available,
                      onChanged: _toggleOnline,
                    ),
                  ),
                  if (kyc != 'approved') ...[
                    const SizedBox(height: 12),
                    Card(
                      color: AppColors.warnBg,
                      child: ListTile(
                        leading: const Icon(Icons.verified_user_outlined, color: AppColors.warn),
                        title: const Text('Complete KYC to go online', style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.warn)),
                        trailing: TextButton(onPressed: () => widget.onTab(3), child: const Text('Open')),
                      ),
                    ),
                  ],
                  const SizedBox(height: 18),
                  SectionHeader('Pending requests (${requests.length})'),
                  const SizedBox(height: 8),
                  if (requests.isEmpty)
                    const Text('No pending booking requests.', style: TextStyle(color: AppColors.muted))
                  else
                    ...requests.map((b) => Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Card(
                            child: ListTile(
                              title: Text('${b['parent_name'] ?? 'Parent'} · ${widget.auth.categoryName(b['category']?.toString() ?? '')}', style: const TextStyle(fontWeight: FontWeight.w700)),
                              subtitle: Text('${b['mode'] ?? ''} · ${formatRs(b['total_amount'] ?? 0)}'),
                              trailing: StatusBadge(b['status']?.toString() ?? ''),
                              onTap: () => Navigator.push(
                                context,
                                MaterialPageRoute(builder: (_) => BookingDetailScreen(auth: widget.auth, bookingId: (b['id'] as num).toInt())),
                              ).then((_) => _load()),
                            ),
                          ),
                        )),
                  const SizedBox(height: 18),
                  const SectionHeader('Next 7 days'),
                  const SizedBox(height: 8),
                  if (_agenda.isEmpty)
                    const EmptyState(icon: Icons.event_available, title: 'No classes scheduled in the next 7 days')
                  else
                    ..._agenda.map((s) => Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Card(
                            child: ListTile(
                              title: Text('${formatDate(s['session_date'])} · ${s['start_time'] ?? ''}', style: const TextStyle(fontWeight: FontWeight.w700)),
                              subtitle: Text('${s['student_name'] ?? s['child_name'] ?? 'Student'} · ${s['mode'] ?? ''}'),
                              trailing: StatusBadge(s['status']?.toString() ?? 'scheduled'),
                              onTap: s['booking_id'] != null
                                  ? () => Navigator.push(
                                        context,
                                        MaterialPageRoute(builder: (_) => BookingDetailScreen(auth: widget.auth, bookingId: (s['booking_id'] as num).toInt())),
                                      ).then((_) => _load())
                                  : null,
                            ),
                          ),
                        )),
                ],
              ),
            ),
    );
  }
}
