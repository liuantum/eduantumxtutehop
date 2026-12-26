import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import '../core/auth_state.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../core/widgets.dart';

class WalletScreen extends StatefulWidget {
  final AuthState auth;

  const WalletScreen({super.key, required this.auth});

  @override
  State<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends State<WalletScreen> {
  Map<String, dynamic>? _data;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await widget.auth.api.get('/wallet');
      await widget.auth.refreshMe();
      setState(() => _data = res);
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _demoTopUp() async {
    final ctrl = TextEditingController(text: '1000');
    final amount = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add money (Demo mode)'),
        content: TextField(
          controller: ctrl,
          keyboardType: TextInputType.number,
          decoration: const InputDecoration(labelText: 'Amount in ₹'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size(100, 42)),
            onPressed: () => Navigator.pop(ctx, ctrl.text),
            child: const Text('Add'),
          ),
        ],
      ),
    );
    if (amount == null || amount.trim().isEmpty) return;
    try {
      await widget.auth.api.post('/wallet/topup', {'amount': num.tryParse(amount) ?? 0});
      if (mounted) showSnack(context, 'Wallet topped up!');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _manualUpiRequest() async {
    final amountCtrl = TextEditingController();
    final utrCtrl = TextEditingController();
    String? pickedPath;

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
              const Text('Manual UPI Payment', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              if ((_data?['upi_id']?.toString() ?? '').isNotEmpty) ...[
                const SizedBox(height: 6),
                Text('Pay to UPI: ${_data!['upi_id']}', style: const TextStyle(color: AppColors.primary, fontWeight: FontWeight.w600)),
              ],
              const SizedBox(height: 14),
              TextField(controller: amountCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Amount paid (₹)')),
              const SizedBox(height: 10),
              TextField(controller: utrCtrl, decoration: const InputDecoration(labelText: 'UTR / Reference number')),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () async {
                  final files = await FilePicker.pickFiles(type: FileType.image);
                  if (files.isNotEmpty && files.first.path != null) {
                    setModal(() => pickedPath = files.first.path);
                  }
                },
                icon: const Icon(Icons.upload_file),
                label: Text(pickedPath == null ? 'Attach screenshot (optional)' : 'Screenshot attached'),
              ),
              const SizedBox(height: 14),
              FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Submit for verification')),
            ],
          ),
        ),
      ),
    );
    if (ok != true) return;
    try {
      if (pickedPath != null) {
        await widget.auth.api.upload(
          '/wallet/manual',
          field: 'proof',
          filePath: pickedPath!,
          fields: {'amount': amountCtrl.text.trim(), 'utr': utrCtrl.text.trim()},
        );
      } else {
        await widget.auth.api.post('/wallet/manual', {
          'amount': num.tryParse(amountCtrl.text.trim()) ?? 0,
          'utr': utrCtrl.text.trim(),
        });
      }
      if (mounted) showSnack(context, 'Payment submitted for verification');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _withdraw() async {
    final amountCtrl = TextEditingController();
    final upiCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Withdraw to UPI'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: amountCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Amount (₹)')),
            const SizedBox(height: 10),
            TextField(controller: upiCtrl, decoration: const InputDecoration(labelText: 'UPI ID (e.g. name@upi)')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size(110, 42)),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Request'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.auth.api.post('/wallet/withdraw', {
        'amount': num.tryParse(amountCtrl.text.trim()) ?? 0,
        'upi_id': upiCtrl.text.trim(),
      });
      if (mounted) showSnack(context, 'Withdrawal requested');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final txns = List<Map<String, dynamic>>.from(_data?['txns'] ?? []);
    final demoEnabled = _data?['demo_enabled'] == true;

    return Scaffold(
      appBar: AppBar(title: const Text('Wallet')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: AppColors.primary,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Available balance', style: TextStyle(color: Colors.white70, fontSize: 13)),
                        const SizedBox(height: 6),
                        Text(
                          formatRs(_data?['balance'] ?? 0),
                          style: const TextStyle(color: Colors.white, fontSize: 32, fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 16),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            if (demoEnabled)
                              ElevatedButton.icon(
                                onPressed: _demoTopUp,
                                icon: const Icon(Icons.add, size: 18),
                                label: const Text('Demo top-up'),
                              ),
                            ElevatedButton.icon(
                              onPressed: _manualUpiRequest,
                              icon: const Icon(Icons.qr_code, size: 18),
                              label: const Text('Add via UPI'),
                            ),
                            OutlinedButton.icon(
                              style: OutlinedButton.styleFrom(
                                foregroundColor: Colors.white,
                                side: const BorderSide(color: Colors.white54),
                                minimumSize: const Size(0, 40),
                              ),
                              onPressed: _withdraw,
                              icon: const Icon(Icons.account_balance_wallet_outlined, size: 18),
                              label: const Text('Withdraw'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),
                  const SectionHeader('Transactions'),
                  const SizedBox(height: 8),
                  if (txns.isEmpty)
                    const EmptyState(icon: Icons.receipt_long_outlined, title: 'No transactions yet')
                  else
                    ...txns.map((t) {
                      final amt = (t['amount'] as num?)?.toInt() ?? 0;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Card(
                          child: ListTile(
                            title: Text(t['note']?.toString() ?? t['type']?.toString() ?? 'Transaction', style: const TextStyle(fontWeight: FontWeight.w600)),
                            subtitle: Text(formatDateTime(t['created_at'])),
                            trailing: Text(
                              '${amt >= 0 ? '+' : ''}${formatRs(amt)}',
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                color: amt >= 0 ? AppColors.ok : AppColors.bad,
                              ),
                            ),
                          ),
                        ),
                      );
                    }),
                ],
              ),
            ),
    );
  }
}
