import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import '../../core/auth_state.dart';
import '../../core/formatters.dart';
import '../../core/widgets.dart';

class TutorProfileScreen extends StatefulWidget {
  final AuthState auth;

  const TutorProfileScreen({super.key, required this.auth});

  @override
  State<TutorProfileScreen> createState() => _TutorProfileScreenState();
}

class _TutorProfileScreenState extends State<TutorProfileScreen> {
  Map<String, dynamic>? _profile;
  List<String> _kycTypes = [];
  bool _loading = true;

  final _bioCtrl = TextEditingController();
  final _qualCtrl = TextEditingController();
  final _rateCtrl = TextEditingController();
  final _expCtrl = TextEditingController();
  final _addrCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _bioCtrl.dispose();
    _qualCtrl.dispose();
    _rateCtrl.dispose();
    _expCtrl.dispose();
    _addrCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await widget.auth.api.get('/me/profile');
      final p = res['profile'] as Map<String, dynamic>? ?? {};
      setState(() {
        _profile = p;
        _kycTypes = List<String>.from(res['kyc_types'] ?? []);
        _bioCtrl.text = p['bio']?.toString() ?? '';
        _qualCtrl.text = p['qualification']?.toString() ?? '';
        _rateCtrl.text = (((p['rate_per_session'] as num?) ?? 0) / 100).round().toString();
        _expCtrl.text = (p['experience_years'] ?? 0).toString();
        _addrCtrl.text = p['address']?.toString() ?? '';
      });
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    try {
      await widget.auth.api.put('/me/profile', {
        'bio': _bioCtrl.text.trim(),
        'qualification': _qualCtrl.text.trim(),
        'rate_per_session': num.tryParse(_rateCtrl.text.trim()) ?? 300,
        'experience_years': int.tryParse(_expCtrl.text.trim()) ?? 1,
        'address': _addrCtrl.text.trim(),
        'categories': _profile?['categories'] ?? ['maths'],
        'mode': _profile?['mode'] ?? 'both',
      });
      if (mounted) showSnack(context, 'Profile saved');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _uploadKyc(String docType) async {
    final files = await FilePicker.pickFiles(type: FileType.image);
    if (files.isEmpty || files.first.path == null) return;
    try {
      await widget.auth.api.upload('/me/kyc', field: 'file', filePath: files.first.path!, fields: {'type': docType});
      if (mounted) showSnack(context, 'Uploaded $docType');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _submitKyc() async {
    try {
      await widget.auth.api.post('/me/kyc/submit');
      if (mounted) showSnack(context, 'KYC submitted for review');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final kyc = _profile?['kyc_status']?.toString() ?? 'not_submitted';

    return Scaffold(
      appBar: AppBar(title: const Text('Profile & KYC')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text('Tutor Profile', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                        const SizedBox(height: 12),
                        TextField(controller: _qualCtrl, decoration: const InputDecoration(labelText: 'Qualification')),
                        const SizedBox(height: 10),
                        TextField(controller: _rateCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Fee per hour (₹)')),
                        const SizedBox(height: 10),
                        TextField(controller: _expCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Years of experience')),
                        const SizedBox(height: 10),
                        TextField(controller: _addrCtrl, decoration: const InputDecoration(labelText: 'Area / Address')),
                        const SizedBox(height: 10),
                        TextField(controller: _bioCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Bio')),
                        const SizedBox(height: 14),
                        FilledButton(onPressed: _save, child: const Text('Save profile')),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            const Expanded(child: Text('KYC Verification', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800))),
                            StatusBadge(kyc),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: _kycTypes
                              .map((type) => OutlinedButton.icon(
                                    style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40)),
                                    onPressed: () => _uploadKyc(type),
                                    icon: const Icon(Icons.upload_file, size: 16),
                                    label: Text(titleStatus(type)),
                                  ))
                              .toList(),
                        ),
                        const SizedBox(height: 12),
                        if (kyc != 'approved')
                          FilledButton(onPressed: _submitKyc, child: const Text('Submit KYC for approval')),
                      ],
                    ),
                  ),
                ),
              ],
            ),
    );
  }
}
