import 'package:flutter/material.dart';
import '../core/auth_state.dart';
import '../core/formatters.dart';
import '../core/widgets.dart';

class NotificationsScreen extends StatefulWidget {
  final AuthState auth;

  const NotificationsScreen({super.key, required this.auth});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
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
      final res = await widget.auth.api.get('/auth/notifications');
      setState(() => _items = List<Map<String, dynamic>>.from(res['items'] ?? []));
      widget.auth.unreadCount = 0;
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Notifications')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _items.isEmpty
              ? const EmptyState(icon: Icons.notifications_none, title: 'All caught up')
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _items.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (_, i) {
                      final n = _items[i];
                      return Card(
                        child: ListTile(
                          leading: const Icon(Icons.notifications_outlined),
                          title: Text(n['text']?.toString() ?? ''),
                          subtitle: Text(formatDateTime(n['created_at'])),
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}
