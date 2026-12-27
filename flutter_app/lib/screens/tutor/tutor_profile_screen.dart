import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import '../../core/auth_state.dart';
import '../../core/formatters.dart';
import '../../core/place.dart';
import '../../core/theme.dart';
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
  List<String> _required = [];
  Set<String> _uploaded = {};
  Set<String> _cats = {};
  String _mode = 'both';
  bool _trial = false;
  double? _lat, _lng;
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
    try {
      final res = await widget.auth.api.get('/me/profile');
      final p = res['profile'] as Map<String, dynamic>? ?? {};
      setState(() {
        _profile = p;
        _kycTypes = List<String>.from(res['kyc_types'] ?? []);
        _required = List<String>.from(res['required'] ?? []);
        _uploaded = {for (final d in res['docs'] ?? []) d['doc_type'].toString()};
        _cats = Set<String>.from(p['categories'] ?? []);
        _mode = p['mode']?.toString() ?? 'both';
        _trial = p['offers_trial'] == 1;
        _lat = (p['lat'] as num?)?.toDouble();
        _lng = (p['lng'] as num?)?.toDouble();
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

  Future<void> _choosePlace() async {
    final p = await pickPlace(context, title: 'Where do you teach from?');
    if (p == null || !mounted) return;
    setState(() {
      _lat = p.lat;
      _lng = p.lng;
      _addrCtrl.text = p.address;
    });
  }

  Future<void> _save() async {
    if (_cats.isEmpty) return showSnack(context, 'Pick at least one subject you teach', isError: true);
    if (_lat == null) return showSnack(context, 'Set your teaching location first', isError: true);
    try {
      await widget.auth.api.put('/me/profile', {
        'bio': _bioCtrl.text.trim(),
        'qualification': _qualCtrl.text.trim(),
        'rate_per_session': num.tryParse(_rateCtrl.text.trim()) ?? 300,
        'experience_years': int.tryParse(_expCtrl.text.trim()) ?? 1,
        'address': _addrCtrl.text.trim(),
        'categories': _cats.toList(),
        'mode': _mode,
        'lat': _lat,
        'lng': _lng,
        'offers_trial': _trial,
        // Not editable here, but the server replaces the whole profile, so the saved values are sent back.
        'trial_fee': ((_profile?['trial_fee'] as num?) ?? 0) / 100,
        'gender': _profile?['gender'],
        'pan_number': _profile?['pan_number'],
        'gstin': _profile?['gstin'],
      });
      if (mounted) showSnack(context, 'Profile saved');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _uploadKyc(String docType) async {
    final files = await FilePicker.pickFiles(type: FileType.image);
    if (files.isEmpty) return;
    try {
      await widget.auth.api.upload('/me/kyc', field: 'file', bytes: await files.first.readAsBytes(), filename: files.first.name, fields: {'doc_type': docType});
      if (!mounted) return;
      // Only tick the document: reloading would discard profile edits that are not saved yet.
      setState(() => _uploaded.add(docType));
      showSnack(context, 'Uploaded ${titleStatus(docType)}');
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
                        OutlinedButton.icon(
                          onPressed: _choosePlace,
                          icon: const Icon(Icons.place_outlined, size: 18),
                          label: Text(_lat == null ? 'Set teaching location' : 'Change teaching location'),
                        ),
                        const SizedBox(height: 10),
                        TextField(controller: _addrCtrl, decoration: const InputDecoration(labelText: 'Area / Address')),
                        const SizedBox(height: 10),
                        DropdownButtonFormField<String>(
                          initialValue: _mode,
                          decoration: const InputDecoration(labelText: 'Where you teach'),
                          items: const [
                            DropdownMenuItem(value: 'both', child: Text('Online and at home')),
                            DropdownMenuItem(value: 'online', child: Text('Online only')),
                            DropdownMenuItem(value: 'offline', child: Text('At the student\'s home only')),
                          ],
                          onChanged: (v) => setState(() => _mode = v ?? 'both'),
                        ),
                        const SizedBox(height: 12),
                        const Text('Subjects and skills you teach', style: TextStyle(fontWeight: FontWeight.w700)),
                        const SizedBox(height: 6),
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: [
                            for (final c in widget.auth.categories)
                              FilterChip(
                                label: Text(c['name'].toString()),
                                selected: _cats.contains(c['slug']),
                                onSelected: (on) => setState(() => on ? _cats.add(c['slug']) : _cats.remove(c['slug'])),
                              ),
                          ],
                        ),
                        SwitchListTile(
                          contentPadding: EdgeInsets.zero,
                          title: const Text('Offer a trial class'),
                          value: _trial,
                          onChanged: (v) => setState(() => _trial = v),
                        ),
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
                        if ((_profile?['kyc_note']?.toString() ?? '').isNotEmpty) ...[
                          const SizedBox(height: 8),
                          Text('Our team wrote: ${_profile!['kyc_note']}', style: const TextStyle(color: AppColors.bad)),
                        ],
                        const SizedBox(height: 6),
                        Text('Needed: ${_required.map(titleStatus).join(', ')}. The others are optional. Save your profile before submitting.', style: const TextStyle(color: AppColors.muted)),
                        const SizedBox(height: 10),
                        if (kyc != 'approved') Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: _kycTypes
                              .map((type) => OutlinedButton.icon(
                                    style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40)),
                                    onPressed: () => _uploadKyc(type),
                                    icon: Icon(_uploaded.contains(type) ? Icons.check_circle : Icons.upload_file, size: 16, color: _uploaded.contains(type) ? AppColors.ok : null),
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
