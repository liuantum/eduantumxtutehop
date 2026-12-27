import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../core/auth_state.dart';
import '../../core/formatters.dart';
import '../../core/place.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../booking_detail_screen.dart';
import 'children_screen.dart';

class TutorDetailScreen extends StatefulWidget {
  final AuthState auth;
  final int tutorId;
  final String defaultMode;
  final Place? place;

  const TutorDetailScreen({super.key, required this.auth, required this.tutorId, this.defaultMode = 'online', this.place});

  @override
  State<TutorDetailScreen> createState() => _TutorDetailScreenState();
}

class _TutorDetailScreenState extends State<TutorDetailScreen> {
  Map<String, dynamic>? _tutor;
  List<Map<String, dynamic>> _children = [];
  List<Map<String, dynamic>> _reviews = [];
  bool _loading = true;
  bool _booking = false;

  int? _childId;
  late String _mode;
  String _category = '';
  String _plan = 'once';
  final Set<int> _days = {1, 3, 5}; // 0 = Sunday, as the server counts
  int _duration = 60;
  Place? _place;
  final _addressCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  DateTime _startDate = DateTime.now().add(const Duration(days: 1));
  DateTime _endDate = DateTime.now().add(const Duration(days: 7));
  TimeOfDay _startTime = const TimeOfDay(hour: 17, minute: 0);
  final _couponCtrl = TextEditingController();
  Map<String, dynamic>? _quote;

  @override
  void initState() {
    super.initState();
    _mode = widget.defaultMode;
    _setPlace(widget.place);
    _load();
  }

  @override
  void dispose() {
    _couponCtrl.dispose();
    _addressCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  void _setPlace(Place? p) {
    _place = p;
    if (p != null) _addressCtrl.text = p.address;
    _quote = null;
  }

  Future<void> _choosePlace() async {
    final p = await pickPlace(context, title: 'Where should the tutor come?');
    if (p == null) return;
    await p.save();
    if (mounted) setState(() => _setPlace(p));
  }

  Future<void> _addChild() async {
    await Navigator.push(context, MaterialPageRoute(builder: (_) => ChildrenScreen(auth: widget.auth)));
    if (mounted) _load();
  }

  /// Checks what the server can't explain well. Returns a message to show, or null when the form is complete.
  String? _missing() {
    if (_children.isEmpty) return 'Add your child first';
    if (_mode == 'offline' && _place == null) return 'Set your home location first';
    if (_mode == 'offline' && _addressCtrl.text.trim().length < 5) return 'Enter your full address';
    if (_plan == 'custom' && _days.isEmpty) return 'Pick at least one weekday';
    return null;
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        widget.auth.api.get('/tutors/${widget.tutorId}'),
        widget.auth.api.get('/children').catchError((_) => <String, dynamic>{'items': []}),
      ]);
      final t = results[0]['tutor'] as Map<String, dynamic>?;
      final kids = List<Map<String, dynamic>>.from(results[1]['items'] ?? []);
      final cats = (t?['categories'] is List) ? (t!['categories'] as List) : [];
      setState(() {
        _tutor = t;
        _reviews = List<Map<String, dynamic>>.from(results[0]['reviews'] ?? []);
        _children = kids;
        if (_childId == null && kids.isNotEmpty) _childId = (kids.first['id'] as num).toInt();
        if (_category.isEmpty && cats.isNotEmpty) _category = cats.first.toString();
        if (t != null && t['mode'] != 'both') _mode = t['mode'].toString();
      });
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String get _timeStr => '${_startTime.hour.toString().padLeft(2, '0')}:${_startTime.minute.toString().padLeft(2, '0')}';

  Map<String, dynamic> _payload() {
    final df = DateFormat('yyyy-MM-dd');
    return {
      'tutor_id': widget.tutorId,
      if (_childId != null) 'child_id': _childId,
      'category': _category,
      'mode': _mode,
      'schedule_type': _plan,
      if (_plan == 'custom') 'days': _days.toList(),
      'start_date': df.format(_startDate),
      'end_date': _plan == 'daily' || _plan == 'custom' ? df.format(_endDate) : df.format(_startDate),
      'time': _timeStr,
      'duration_min': _plan == 'trial' ? 30 : _duration,
      if (_mode == 'offline' && _place != null) ...{
        'lat': _place!.lat,
        'lng': _place!.lng,
        'address': _addressCtrl.text.trim(),
      },
      if (_notesCtrl.text.trim().isNotEmpty) 'notes': _notesCtrl.text.trim(),
      if (_couponCtrl.text.trim().isNotEmpty) 'coupon': _couponCtrl.text.trim(),
    };
  }

  Future<void> _pickDate(bool isStart) async {
    final initial = isStart ? _startDate : _endDate;
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked == null) return;
    setState(() {
      if (isStart) {
        _startDate = picked;
        if (_endDate.isBefore(_startDate)) _endDate = _startDate.add(const Duration(days: 6));
      } else {
        _endDate = picked;
      }
      _quote = null;
    });
  }

  Future<void> _pickTime() async {
    final picked = await showTimePicker(context: context, initialTime: _startTime);
    if (picked != null) setState(() => _startTime = picked);
  }

  Future<void> _getQuote() async {
    final missing = _missing();
    if (missing != null) return showSnack(context, missing, isError: true);
    try {
      final res = await widget.auth.api.post('/bookings/quote', _payload());
      if (mounted) setState(() => _quote = res);
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _book() async {
    // The price is always shown before the wallet is charged.
    if (_quote == null) return _getQuote();
    setState(() => _booking = true);
    try {
      final res = await widget.auth.api.post('/bookings', _payload());
      final id = res['id'] as num;
      if (mounted) {
        showSnack(context, 'Booking requested!');
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (_) => BookingDetailScreen(auth: widget.auth, bookingId: id.toInt())),
        );
      }
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _booking = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = _tutor;
    final cats = (t?['categories'] is List) ? (t!['categories'] as List).map((e) => e.toString()).toList() : <String>[];
    final df = DateFormat('d MMM y');

    return Scaffold(
      appBar: AppBar(title: Text(t?['name']?.toString() ?? 'Tutor')),
      body: _loading || t == null
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(t['name']?.toString() ?? '', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                        const SizedBox(height: 4),
                        Text([if ('${t['qualification'] ?? ''}'.isNotEmpty) t['qualification'], '${t['experience_years'] ?? 0} yrs exp', if (t['rating'] != null) '★ ${t['rating']} (${t['reviews']})'].join(' · '), style: const TextStyle(color: AppColors.muted)),
                        const SizedBox(height: 8),
                        Text(t['bio']?.toString() ?? ''),
                        const SizedBox(height: 10),
                        Text('${formatRs(t['rate_per_session'] ?? 0)} / hour', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: AppColors.primary)),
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
                        const Text('Book a class', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                        const SizedBox(height: 12),
                        if (_children.isNotEmpty)
                          DropdownButtonFormField<int>(
                            initialValue: _childId,
                            decoration: const InputDecoration(labelText: 'Child'),
                            items: _children
                                .map((c) => DropdownMenuItem(value: (c['id'] as num).toInt(), child: Text(c['name']?.toString() ?? '')))
                                .toList(),
                            onChanged: (v) => setState(() => _childId = v),
                          )
                        else
                          OutlinedButton.icon(
                            onPressed: _addChild,
                            icon: const Icon(Icons.child_care, size: 18),
                            label: const Text('Add your child first'),
                          ),
                        if (t['mode'] == 'both') ...[
                          const SizedBox(height: 10),
                          SegmentedButton<String>(
                            segments: const [
                              ButtonSegment(value: 'online', label: Text('Online')),
                              ButtonSegment(value: 'offline', label: Text('At home')),
                            ],
                            selected: {_mode},
                            onSelectionChanged: (s) => setState(() {
                              _mode = s.first;
                              _quote = null;
                            }),
                          ),
                        ],
                        if (_mode == 'offline') ...[
                          const SizedBox(height: 10),
                          OutlinedButton.icon(
                            onPressed: _choosePlace,
                            icon: const Icon(Icons.place_outlined, size: 18),
                            label: Text(_place == null ? 'Set home location' : 'Change home location'),
                          ),
                          if (_place != null) ...[
                            const SizedBox(height: 10),
                            TextField(
                              controller: _addressCtrl,
                              maxLines: 2,
                              maxLength: 300,
                              decoration: const InputDecoration(labelText: 'Full address with flat or house number'),
                            ),
                          ],
                        ],
                        const SizedBox(height: 10),
                        if (cats.isNotEmpty)
                          DropdownButtonFormField<String>(
                            initialValue: _category.isNotEmpty ? _category : cats.first,
                            decoration: const InputDecoration(labelText: 'Subject'),
                            items: cats.map((s) => DropdownMenuItem(value: s, child: Text(widget.auth.categoryName(s)))).toList(),
                            onChanged: (v) => setState(() {
                              _category = v ?? cats.first;
                              _quote = null;
                            }),
                          ),
                        const SizedBox(height: 10),
                        DropdownButtonFormField<String>(
                          initialValue: _plan,
                          decoration: const InputDecoration(labelText: 'Plan'),
                          items: [
                            const DropdownMenuItem(value: 'once', child: Text('One class')),
                            if (t['offers_trial'] == true)
                              DropdownMenuItem(value: 'trial', child: Text('Trial class (${(t['trial_fee'] ?? 0) == 0 ? 'free' : formatRs(t['trial_fee'])}, 30 min)')),
                            const DropdownMenuItem(value: 'daily', child: Text('Every day')),
                            const DropdownMenuItem(value: 'custom', child: Text('Chosen weekdays')),
                          ],
                          onChanged: (v) => setState(() {
                            _plan = v ?? 'once';
                            _quote = null;
                          }),
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed: () => _pickDate(true),
                                icon: const Icon(Icons.calendar_today, size: 16),
                                label: Text(df.format(_startDate)),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed: _pickTime,
                                icon: const Icon(Icons.access_time, size: 16),
                                label: Text(_timeStr),
                              ),
                            ),
                          ],
                        ),
                        if (_plan == 'custom') ...[
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 6,
                            children: [
                              for (final (day, name) in const [(1, 'Mon'), (2, 'Tue'), (3, 'Wed'), (4, 'Thu'), (5, 'Fri'), (6, 'Sat'), (0, 'Sun')])
                                FilterChip(
                                  label: Text(name),
                                  selected: _days.contains(day),
                                  onSelected: (on) => setState(() {
                                    on ? _days.add(day) : _days.remove(day);
                                    _quote = null;
                                  }),
                                ),
                            ],
                          ),
                        ],
                        if (_plan != 'trial') ...[
                          const SizedBox(height: 10),
                          DropdownButtonFormField<int>(
                            initialValue: _duration,
                            decoration: const InputDecoration(labelText: 'Class length'),
                            items: const [
                              DropdownMenuItem(value: 30, child: Text('30 minutes')),
                              DropdownMenuItem(value: 45, child: Text('45 minutes')),
                              DropdownMenuItem(value: 60, child: Text('1 hour')),
                              DropdownMenuItem(value: 90, child: Text('1 hour 30 minutes')),
                              DropdownMenuItem(value: 120, child: Text('2 hours')),
                            ],
                            onChanged: (v) => setState(() {
                              _duration = v ?? 60;
                              _quote = null;
                            }),
                          ),
                        ],
                        if (_plan == 'daily' || _plan == 'custom') ...[
                          const SizedBox(height: 8),
                          OutlinedButton.icon(
                            onPressed: () => _pickDate(false),
                            icon: const Icon(Icons.event, size: 16),
                            label: Text('End date: ${df.format(_endDate)}'),
                          ),
                        ],
                        const SizedBox(height: 10),
                        TextField(controller: _notesCtrl, decoration: const InputDecoration(labelText: 'Notes for the tutor (optional)')),
                        const SizedBox(height: 10),
                        TextField(
                          controller: _couponCtrl,
                          onChanged: (_) => setState(() => _quote = null),
                          decoration: const InputDecoration(labelText: 'Coupon code (optional)'),
                        ),
                        if (_quote != null) ...[
                          const SizedBox(height: 10),
                          Text(
                            '${_quote!['sessions']} ${_quote!['sessions'] == 1 ? 'class' : 'classes'} x ${formatRs(_quote!['rate'])}'
                            '${(_quote!['discount'] as num) > 0 ? ' - ${formatRs(_quote!['discount'])} discount' : ''}',
                            style: const TextStyle(color: AppColors.muted),
                          ),
                          Text('Total: ${formatRs(_quote!['amount'])}', style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.ok)),
                          if ((_quote!['wallet_balance'] as num) < (_quote!['amount'] as num))
                            Text(
                              'Your wallet has ${formatRs(_quote!['wallet_balance'])}. Add money in Wallet before booking.',
                              style: const TextStyle(color: AppColors.bad),
                            ),
                        ],
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: FilledButton(
                                onPressed: _booking ? null : _book,
                                child: Text(_booking
                                    ? 'Booking...'
                                    : _quote == null
                                        ? 'Continue'
                                        : 'Pay ${formatRs(_quote!['amount'])}'),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
                if (_reviews.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  const SectionHeader('Reviews'),
                  const SizedBox(height: 8),
                  ..._reviews.map((r) => Card(
                        child: ListTile(
                          title: Text('${r['rating'] ?? 5} ★ · ${r['name'] ?? 'Parent'}'),
                          subtitle: Text(r['comment']?.toString() ?? ''),
                        ),
                      )),
                ],
              ],
            ),
    );
  }
}
