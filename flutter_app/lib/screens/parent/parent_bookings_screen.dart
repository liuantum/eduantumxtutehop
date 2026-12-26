import 'package:flutter/material.dart';
import '../../core/auth_state.dart';
import '../../core/formatters.dart';
import '../../core/widgets.dart';
import '../booking_detail_screen.dart';

class ParentBookingsScreen extends StatefulWidget {
  final AuthState auth;

  const ParentBookingsScreen({super.key, required this.auth});

  @override
  State<ParentBookingsScreen> createState() => _ParentBookingsScreenState();
}

class _ParentBookingsScreenState extends State<ParentBookingsScreen> {
  List<Map<String, dynamic>> _items = [];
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
      setState(() => _items = List<Map<String, dynamic>>.from(res['items'] ?? []));
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('My Classes')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _items.isEmpty
              ? const EmptyState(icon: Icons.calendar_today_outlined, title: 'No bookings yet')
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _items.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final b = _items[i];
                      return Card(
                        child: ListTile(
                          title: Text('${b['tutor_name'] ?? 'Tutor'} · ${widget.auth.categoryName(b['category']?.toString() ?? '')}', style: const TextStyle(fontWeight: FontWeight.w700)),
                          subtitle: Text('${b['mode'] ?? ''} · ${b['start_time'] ?? ''} · ${formatRs(b['total_amount'] ?? 0)}'),
                          trailing: StatusBadge(b['status']?.toString() ?? ''),
                          onTap: () => Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => BookingDetailScreen(auth: widget.auth, bookingId: (b['id'] as num).toInt())),
                          ).then((_) => _load()),
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}
