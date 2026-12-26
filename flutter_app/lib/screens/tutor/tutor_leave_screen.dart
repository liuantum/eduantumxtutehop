import 'package:flutter/material.dart';
import '../../core/auth_state.dart';
import '../../core/formatters.dart';
import '../../core/widgets.dart';

class TutorLeaveScreen extends StatefulWidget {
  final AuthState auth;

  const TutorLeaveScreen({super.key, required this.auth});

  @override
  State<TutorLeaveScreen> createState() => _TutorLeaveScreenState();
}

class _TutorLeaveScreenState extends State<TutorLeaveScreen> {
  List<Map<String, dynamic>> _items = [];
  List<Map<String, dynamic>> _holidays = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await widget.auth.api.get('/tutor/leave');
      setState(() {
        _items = List<Map<String, dynamic>>.from(res['items'] ?? []);
        _holidays = List<Map<String, dynamic>>.from(res['holidays'] ?? []);
      });
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addLeave() async {
    final dateCtrl = TextEditingController();
    final reasonCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Plan leave day'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: dateCtrl, decoration: const InputDecoration(labelText: 'Date (YYYY-MM-DD)')),
            const SizedBox(height: 8),
            TextField(controller: reasonCtrl, decoration: const InputDecoration(labelText: 'Reason (optional)')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(90, 42)), onPressed: () => Navigator.pop(ctx, true), child: const Text('Add')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.auth.api.post('/tutor/leave', {
        'leave_date': dateCtrl.text.trim(),
        'reason': reasonCtrl.text.trim(),
      });
      if (mounted) showSnack(context, 'Leave added');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Leave Days')),
      floatingActionButton: FloatingActionButton.extended(onPressed: _addLeave, icon: const Icon(Icons.add), label: const Text('Plan leave')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                const SectionHeader('My leave days'),
                const SizedBox(height: 8),
                if (_items.isEmpty)
                  const EmptyState(icon: Icons.event_available, title: 'No planned leave days')
                else
                  ..._items.map((l) => Card(
                        child: ListTile(
                          title: Text(formatDate(l['leave_date'])),
                          subtitle: Text(l['reason']?.toString() ?? ''),
                        ),
                      )),
                const SizedBox(height: 20),
                const SectionHeader('Platform holidays'),
                const SizedBox(height: 8),
                ..._holidays.map((h) => Card(
                      child: ListTile(
                        title: Text(h['name']?.toString() ?? 'Holiday'),
                        subtitle: Text(formatDate(h['holiday_date'])),
                      ),
                    )),
              ],
            ),
    );
  }
}
