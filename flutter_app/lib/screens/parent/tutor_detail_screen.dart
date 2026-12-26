import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../core/auth_state.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../booking_detail_screen.dart';

class TutorDetailScreen extends StatefulWidget {
  final AuthState auth;
  final int tutorId;
  final String defaultMode;

  const TutorDetailScreen({super.key, required this.auth, required this.tutorId, this.defaultMode = 'online'});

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
  String _plan = 'single';
  DateTime _startDate = DateTime.now().add(const Duration(days: 1));
  DateTime _endDate = DateTime.now().add(const Duration(days: 7));
  TimeOfDay _startTime = const TimeOfDay(hour: 17, minute: 0);
  final _couponCtrl = TextEditingController();
  Map<String, dynamic>? _quote;

  @override
  void initState() {
    super.initState();
    _mode = widget.defaultMode;
    _load();
  }

  @override
  void dispose() {
    _couponCtrl.dispose();
    super.dispose();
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
        if (kids.isNotEmpty) _childId = (kids.first['id'] as num).toInt();
        if (cats.isNotEmpty) _category = cats.first.toString();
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
      'plan_type': _plan,
      'start_date': df.format(_startDate),
      'end_date': _plan == 'daily' ? df.format(_endDate) : df.format(_startDate),
      'start_time': _timeStr,
      'duration_min': 60,
      if (_couponCtrl.text.trim().isNotEmpty) 'coupon_code': _couponCtrl.text.trim(),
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
    try {
      final res = await widget.auth.api.post('/bookings/quote', _payload());
      setState(() => _quote = res);
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _book() async {
    if (_childId == null) {
      showSnack(context, 'Please add a child first in My children', isError: true);
      return;
    }
    setState(() => _booking = true);
    try {
      final res = await widget.auth.api.post('/bookings', _payload());
      final id = (res['booking']?['id'] ?? res['id']) as num;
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
                        Text('${t['qualification'] ?? ''} · ${t['experience_years'] ?? 0} yrs exp', style: const TextStyle(color: AppColors.muted)),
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
                          ),
                        const SizedBox(height: 10),
                        if (cats.isNotEmpty)
                          DropdownButtonFormField<String>(
                            initialValue: _category.isNotEmpty ? _category : cats.first,
                            decoration: const InputDecoration(labelText: 'Subject'),
                            items: cats.map((s) => DropdownMenuItem(value: s, child: Text(widget.auth.categoryName(s)))).toList(),
                            onChanged: (v) => setState(() => _category = v ?? cats.first),
                          ),
                        const SizedBox(height: 10),
                        DropdownButtonFormField<String>(
                          initialValue: _plan,
                          decoration: const InputDecoration(labelText: 'Plan'),
                          items: const [
                            DropdownMenuItem(value: 'single', child: Text('Single session')),
                            DropdownMenuItem(value: 'trial', child: Text('Trial class')),
                            DropdownMenuItem(value: 'daily', child: Text('Daily classes')),
                          ],
                          onChanged: (v) => setState(() {
                            _plan = v ?? 'single';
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
                        if (_plan == 'daily') ...[
                          const SizedBox(height: 8),
                          OutlinedButton.icon(
                            onPressed: () => _pickDate(false),
                            icon: const Icon(Icons.event, size: 16),
                            label: Text('End date: ${df.format(_endDate)}'),
                          ),
                        ],
                        const SizedBox(height: 10),
                        TextField(controller: _couponCtrl, decoration: const InputDecoration(labelText: 'Coupon code (optional)')),
                        if (_quote != null) ...[
                          const SizedBox(height: 10),
                          Text('Total: ${formatRs(_quote!['total_amount'] ?? _quote!['total'] ?? 0)}', style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.ok)),
                        ],
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(child: OutlinedButton(onPressed: _getQuote, child: const Text('Check price'))),
                            const SizedBox(width: 10),
                            Expanded(
                              child: FilledButton(
                                onPressed: _booking ? null : _book,
                                child: Text(_booking ? 'Booking...' : 'Book & pay'),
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
                          title: Text('${r['rating'] ?? 5} ★ · ${r['parent_name'] ?? 'Parent'}'),
                          subtitle: Text(r['comment']?.toString() ?? ''),
                        ),
                      )),
                ],
              ],
            ),
    );
  }
}
