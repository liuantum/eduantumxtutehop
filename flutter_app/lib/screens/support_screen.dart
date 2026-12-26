import 'package:flutter/material.dart';
import '../core/auth_state.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../core/widgets.dart';

class SupportScreen extends StatefulWidget {
  final AuthState auth;

  const SupportScreen({super.key, required this.auth});

  @override
  State<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends State<SupportScreen> {
  List<Map<String, dynamic>> _tickets = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await widget.auth.api.get('/tickets');
      setState(() => _tickets = List<Map<String, dynamic>>.from(res['items'] ?? []));
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _triggerSos() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Send SOS Alert?'),
        content: const Text('This immediately alerts the Tutehop safety team.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.bad, minimumSize: const Size(110, 42)),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Send SOS'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.auth.api.post('/sos', {'message': 'Emergency alert from Flutter app'});
      if (mounted) showSnack(context, 'SOS alert sent to safety team');
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _createTicket() async {
    final subjCtrl = TextEditingController();
    final msgCtrl = TextEditingController();
    String category = 'general';

    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) => Padding(
          padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('New help ticket', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: category,
                decoration: const InputDecoration(labelText: 'Category'),
                items: const [
                  DropdownMenuItem(value: 'general', child: Text('General')),
                  DropdownMenuItem(value: 'booking', child: Text('Booking')),
                  DropdownMenuItem(value: 'payment', child: Text('Payment')),
                  DropdownMenuItem(value: 'safety', child: Text('Safety (Urgent)')),
                ],
                onChanged: (v) => setModal(() => category = v ?? 'general'),
              ),
              const SizedBox(height: 10),
              TextField(controller: subjCtrl, decoration: const InputDecoration(labelText: 'Subject')),
              const SizedBox(height: 10),
              TextField(controller: msgCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Message')),
              const SizedBox(height: 14),
              FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Submit ticket')),
            ],
          ),
        ),
      ),
    );
    if (ok != true) return;
    try {
      await widget.auth.api.post('/tickets', {
        'category': category,
        'subject': subjCtrl.text.trim(),
        'message': msgCtrl.text.trim(),
      });
      if (mounted) showSnack(context, 'Ticket created');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Help & Support'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: TextButton.icon(
              style: TextButton.styleFrom(foregroundColor: AppColors.bad),
              onPressed: _triggerSos,
              icon: const Icon(Icons.sos),
              label: const Text('SOS'),
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _createTicket,
        icon: const Icon(Icons.add),
        label: const Text('New ticket'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _tickets.isEmpty
              ? const EmptyState(icon: Icons.support_agent, title: 'No help tickets yet')
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _tickets.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (_, i) {
                      final t = _tickets[i];
                      return Card(
                        child: ListTile(
                          title: Text(t['subject']?.toString() ?? 'Ticket', style: const TextStyle(fontWeight: FontWeight.w700)),
                          subtitle: Text('${t['category'] ?? ''} · ${formatDateTime(t['created_at'])}'),
                          trailing: StatusBadge(t['status']?.toString() ?? 'open'),
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}
