import 'package:flutter/material.dart';
import '../../core/auth_state.dart';
import '../../core/formatters.dart';
import '../../core/widgets.dart';

class TutorEarningsScreen extends StatefulWidget {
  final AuthState auth;

  const TutorEarningsScreen({super.key, required this.auth});

  @override
  State<TutorEarningsScreen> createState() => _TutorEarningsScreenState();
}

class _TutorEarningsScreenState extends State<TutorEarningsScreen> {
  Map<String, dynamic>? _earnings;
  Map<String, dynamic>? _payouts;
  final _upiCtrl = TextEditingController();
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _upiCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        widget.auth.api.get('/earnings'),
        widget.auth.api.get('/tutor/payouts'),
      ]);
      setState(() {
        _earnings = results[0];
        _payouts = results[1];
        _upiCtrl.text = results[1]['payout_upi']?.toString() ?? '';
      });
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _saveUpi() async {
    try {
      await widget.auth.api.put('/tutor/payout-upi', {'payout_upi': _upiCtrl.text.trim()});
      if (mounted) showSnack(context, 'Payout UPI saved');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final total = _earnings?['total'] as Map<String, dynamic>? ?? {};
    final month = _earnings?['this_month'] as Map<String, dynamic>? ?? {};
    final weeks = List<Map<String, dynamic>>.from(_payouts?['weeks'] ?? []);

    return Scaffold(
      appBar: AppBar(title: const Text('Earnings')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Row(
                    children: [
                      Expanded(child: StatCard(label: 'This month (net)', value: formatRs(month['net'] ?? 0))),
                      const SizedBox(width: 12),
                      Expanded(child: StatCard(label: 'All-time (net)', value: formatRs(total['net'] ?? 0))),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Text('Payout UPI ID', style: TextStyle(fontWeight: FontWeight.w800)),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              Expanded(child: TextField(controller: _upiCtrl, decoration: const InputDecoration(hintText: 'name@upi'))),
                              const SizedBox(width: 8),
                              FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(80, 50)), onPressed: _saveUpi, child: const Text('Save')),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  const SectionHeader('Weekly payouts'),
                  const SizedBox(height: 8),
                  ...weeks.map((w) => Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Card(
                          child: ListTile(
                            title: Text('${w['week_start']} → ${w['week_end']}', style: const TextStyle(fontWeight: FontWeight.w700)),
                            subtitle: Text('${w['classes'] ?? 0} classes · Fee ${formatRs(w['gross'] ?? 0)}'),
                            trailing: Text(formatRs(w['net'] ?? 0), style: const TextStyle(fontWeight: FontWeight.w800)),
                          ),
                        ),
                      )),
                ],
              ),
            ),
    );
  }
}
