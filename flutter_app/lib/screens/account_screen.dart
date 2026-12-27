import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../core/auth_state.dart';
import '../core/theme.dart';
import '../core/widgets.dart';

class AccountScreen extends StatefulWidget {
  final AuthState auth;

  const AccountScreen({super.key, required this.auth});

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  Map<String, dynamic>? _referrals;

  @override
  void initState() {
    super.initState();
    _loadReferrals();
  }

  Future<void> _loadReferrals() async {
    try {
      final res = await widget.auth.api.get('/referrals');
      if (mounted) setState(() => _referrals = res);
    } catch (_) {}
  }

  Future<void> _updatePref(Map<String, dynamic> patch) async {
    try {
      await widget.auth.api.put('/auth/prefs', patch);
      await widget.auth.refreshMe();
      if (mounted) showSnack(context, 'Preferences saved');
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _verifyEmail() async {
    try {
      final sent = await widget.auth.api.post('/auth/verify-email/send');
      if (!mounted) return;
      final ctrl = TextEditingController(text: sent['dev_code']?.toString());
      final code = await showDialog<String>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Verify your email'),
          content: TextField(controller: ctrl, keyboardType: TextInputType.number, maxLength: 6, decoration: const InputDecoration(labelText: '6-digit code from the email')),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(96, 42)), onPressed: () => Navigator.pop(ctx, ctrl.text.trim()), child: const Text('Verify')),
          ],
        ),
      );
      if (code == null || code.isEmpty) return;
      await widget.auth.api.post('/auth/verify-email', {'code': code});
      await widget.auth.refreshMe();
      if (mounted) {
        setState(() {});
        showSnack(context, 'Email verified');
      }
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _changePassword() async {
    final curCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Change password'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: curCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Current password')),
            const SizedBox(height: 10),
            TextField(controller: newCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'New password')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size(96, 42)),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.auth.api.post('/auth/change-password', {
        'current': curCtrl.text,
        'password': newCtrl.text,
      });
      if (mounted) showSnack(context, 'Password updated');
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final u = widget.auth.user ?? {};
    final refCode = u['referral_code']?.toString() ?? '';
    final lang = u['lang']?.toString() ?? 'en';
    final emailNotif = u['email_notifications'] != false;
    final waNotif = u['whatsapp_alerts'] != false;

    return Scaffold(
      appBar: AppBar(title: const Text('Account')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(u['name']?.toString() ?? '', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 4),
                  Text('${u['email'] ?? ''} · ${u['phone'] ?? ''}', style: const TextStyle(color: AppColors.muted)),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      StatusBadge(u['role']?.toString() ?? ''),
                      const SizedBox(width: 8),
                      u['email_verified'] == true
                          ? const Text('Email verified', style: TextStyle(color: AppColors.ok, fontWeight: FontWeight.w700))
                          : TextButton(onPressed: _verifyEmail, child: const Text('Verify email')),
                    ],
                  ),
                ],
              ),
            ),
          ),
          if (refCode.isNotEmpty) ...[
            const SizedBox(height: 12),
            Card(
              child: ListTile(
                title: const Text('Referral code', style: TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text('$refCode · ${(_referrals?['people'] as List?)?.length ?? 0} referrals'),
                trailing: IconButton(
                  icon: const Icon(Icons.copy),
                  onPressed: () {
                    Clipboard.setData(ClipboardData(text: refCode));
                    showSnack(context, 'Referral code copied');
                  },
                ),
              ),
            ),
          ],
          const SizedBox(height: 12),
          Card(
            child: Column(
              children: [
                ListTile(
                  title: const Text('Language'),
                  trailing: DropdownButton<String>(
                    value: ['en', 'hi', 'kn', 'te'].contains(lang) ? lang : 'en',
                    underline: const SizedBox.shrink(),
                    items: const [
                      DropdownMenuItem(value: 'en', child: Text('English')),
                      DropdownMenuItem(value: 'hi', child: Text('हिन्दी')),
                      DropdownMenuItem(value: 'kn', child: Text('ಕನ್ನಡ')),
                      DropdownMenuItem(value: 'te', child: Text('తెలుగు')),
                    ],
                    onChanged: (v) {
                      if (v != null) _updatePref({'lang': v});
                    },
                  ),
                ),
                const Divider(height: 1),
                SwitchListTile(
                  title: const Text('Email notifications'),
                  value: emailNotif,
                  onChanged: (v) => _updatePref({'email_notifications': v}),
                ),
                const Divider(height: 1),
                SwitchListTile(
                  title: const Text('WhatsApp alerts'),
                  value: waNotif,
                  onChanged: (v) => _updatePref({'whatsapp_alerts': v}),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.lock_outline),
                  title: const Text('Change password'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: _changePassword,
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(foregroundColor: AppColors.bad, side: const BorderSide(color: AppColors.bad)),
            onPressed: () => widget.auth.logout(),
            icon: const Icon(Icons.logout),
            label: const Text('Log out'),
          ),
        ],
      ),
    );
  }
}
