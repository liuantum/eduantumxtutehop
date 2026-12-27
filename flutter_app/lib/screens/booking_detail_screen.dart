import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/auth_state.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../core/widgets.dart';

class BookingDetailScreen extends StatefulWidget {
  final AuthState auth;
  final int bookingId;

  const BookingDetailScreen({super.key, required this.auth, required this.bookingId});

  @override
  State<BookingDetailScreen> createState() => _BookingDetailScreenState();
}

class _BookingDetailScreenState extends State<BookingDetailScreen> with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  Map<String, dynamic>? _booking;
  List<Map<String, dynamic>> _sessions = [];
  List<Map<String, dynamic>> _messages = [];
  List<Map<String, dynamic>> _progress = [];
  List<Map<String, dynamic>> _homework = [];
  bool _loading = true;
  final _msgCtrl = TextEditingController();

  bool get _isTutor => widget.auth.role == 'tutor';

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 3, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    _msgCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await widget.auth.api.get('/bookings/${widget.bookingId}');
      final msgs = await widget.auth.api.get('/bookings/${widget.bookingId}/messages').catchError((_) => <String, dynamic>{'items': []});
      setState(() {
        final b = res['booking'] as Map<String, dynamic>;
        _booking = b;
        _sessions = List<Map<String, dynamic>>.from(b['sessions'] ?? []);
        _progress = List<Map<String, dynamic>>.from(b['progress'] ?? []);
        _homework = List<Map<String, dynamic>>.from(b['homework'] ?? []);
        _messages = List<Map<String, dynamic>>.from(msgs['items'] ?? []);
      });
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _respond(bool accept) async {
    try {
      await widget.auth.api.post('/bookings/${widget.bookingId}/respond', {'accept': accept});
      if (mounted) showSnack(context, accept ? 'Booking accepted' : 'Booking declined');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _cancel() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cancel this booking?'),
        content: const Text('All classes that have not started are cancelled and their fees go back to the parent\'s wallet.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep booking')),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size(96, 42), backgroundColor: AppColors.bad),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Cancel booking'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      final res = await widget.auth.api.post('/bookings/${widget.bookingId}/cancel');
      if (mounted) showSnack(context, 'Booking cancelled. ${formatRs(res['refund'] ?? 0)} refunded to the parent.');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _shareLink() async {
    final ctrl = TextEditingController(text: _booking?['meeting_link']?.toString() ?? 'https://meet.google.com/');
    final link = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Share online class link'),
        content: TextField(controller: ctrl, decoration: const InputDecoration(labelText: 'HTTPS meeting link')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(96, 42)), onPressed: () => Navigator.pop(ctx, ctrl.text), child: const Text('Save')),
        ],
      ),
    );
    if (link == null || link.trim().isEmpty) return;
    try {
      await widget.auth.api.post('/bookings/${widget.bookingId}/link', {'meeting_link': link.trim()});
      if (mounted) showSnack(context, 'Meeting link shared');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _reviewBooking() async {
    int rating = 5;
    final ctrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text('Rate & review tutor'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  5,
                  (i) => IconButton(
                    tooltip: i == 0 ? '1 star' : '${i + 1} stars',
                    icon: Icon(i < rating ? Icons.star : Icons.star_border, color: Colors.amber),
                    onPressed: () => setDlg(() => rating = i + 1),
                  ),
                ),
              ),
              TextField(controller: ctrl, maxLines: 2, decoration: const InputDecoration(labelText: 'Comment (optional)')),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(96, 42)), onPressed: () => Navigator.pop(ctx, true), child: const Text('Submit')),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await widget.auth.api.post('/bookings/${widget.bookingId}/review', {'rating': rating, 'comment': ctrl.text.trim()});
      if (mounted) showSnack(context, 'Thanks for your review!');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _sessionAction(int sid, String path, [Map<String, dynamic>? body]) async {
    try {
      await widget.auth.api.post('/sessions/$sid/$path', body);
      if (mounted) showSnack(context, 'Session updated');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _startWithOtp(int sid) async {
    final ctrl = TextEditingController();
    final otp = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Enter 4-digit start code'),
        content: TextField(controller: ctrl, keyboardType: TextInputType.number, maxLength: 4, decoration: const InputDecoration(labelText: 'Parent OTP')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(96, 42)), onPressed: () => Navigator.pop(ctx, ctrl.text), child: const Text('Start')),
        ],
      ),
    );
    if (otp == null || otp.trim().isEmpty) return;
    await _sessionAction(sid, 'start', {'otp': otp.trim()});
  }

  Future<void> _addProgress() async {
    final topicsCtrl = TextEditingController();
    final notesCtrl = TextEditingController();
    int level = 4;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text('Add progress report'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: topicsCtrl, decoration: const InputDecoration(labelText: 'Topics covered')),
              const SizedBox(height: 8),
              DropdownButtonFormField<int>(
                initialValue: level,
                decoration: const InputDecoration(labelText: 'Understanding'),
                items: const [
                  DropdownMenuItem(value: 1, child: Text('1 - Needs a lot of help')),
                  DropdownMenuItem(value: 2, child: Text('2 - Needs help')),
                  DropdownMenuItem(value: 3, child: Text('3 - Okay')),
                  DropdownMenuItem(value: 4, child: Text('4 - Good')),
                  DropdownMenuItem(value: 5, child: Text('5 - Excellent')),
                ],
                onChanged: (v) => setDlg(() => level = v ?? 4),
              ),
              const SizedBox(height: 8),
              TextField(controller: notesCtrl, maxLines: 2, decoration: const InputDecoration(labelText: 'Strengths / areas to improve')),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(96, 42)), onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await widget.auth.api.post('/bookings/${widget.bookingId}/progress', {
        'topics': topicsCtrl.text.trim(),
        'understanding': level,
        'notes': notesCtrl.text.trim(),
      });
      if (mounted) showSnack(context, 'Progress report added');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _addHomework() async {
    final titleCtrl = TextEditingController();
    final descCtrl = TextEditingController();
    final dueCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Assign homework'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: titleCtrl, decoration: const InputDecoration(labelText: 'Title')),
            const SizedBox(height: 8),
            TextField(controller: descCtrl, decoration: const InputDecoration(labelText: 'Details')),
            const SizedBox(height: 8),
            TextField(controller: dueCtrl, decoration: const InputDecoration(labelText: 'Due date (YYYY-MM-DD)')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(96, 42)), onPressed: () => Navigator.pop(ctx, true), child: const Text('Assign')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.auth.api.post('/bookings/${widget.bookingId}/homework', {
        'title': titleCtrl.text.trim(),
        'details': descCtrl.text.trim(),
        if (dueCtrl.text.trim().isNotEmpty) 'due_date': dueCtrl.text.trim(),
      });
      if (mounted) showSnack(context, 'Homework assigned');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _updateHomework(int hid, String status) async {
    try {
      await widget.auth.api.post('/homework/$hid', {});
      if (mounted) showSnack(context, 'Homework marked $status');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  Future<void> _sendMessage() async {
    final text = _msgCtrl.text.trim();
    if (text.isEmpty) return;
    try {
      await widget.auth.api.post('/bookings/${widget.bookingId}/messages', {'body': text});
      _msgCtrl.clear();
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final b = _booking;
    final status = b?['status']?.toString() ?? '';
    final meetingLink = b?['meeting_link']?.toString() ?? '';
    final other = b?[_isTutor ? 'parent' : 'tutor'] as Map<String, dynamic>?;
    final child = b?['child'] as Map<String, dynamic>?;
    final canReview = !_isTutor && b?['review'] == null && _sessions.any((s) => s['status'] == 'completed');

    return Scaffold(
      appBar: AppBar(
        title: Text('Booking #${widget.bookingId}'),
        bottom: TabBar(
          controller: _tabs,
          tabs: const [
            Tab(text: 'Classes'),
            Tab(text: 'Chat'),
            Tab(text: 'Progress'),
          ],
        ),
      ),
      body: _loading || b == null
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabs,
              children: [
                RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      widget.auth.categoryName(b['category']?.toString() ?? ''),
                                      style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                                    ),
                                  ),
                                  StatusBadge(status),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Text('${modeLabel(b['mode'])} · ${b['time'] ?? ''} · ${b['duration_min'] ?? 60} min · ${formatRs(b['amount'] ?? 0)}', style: const TextStyle(color: AppColors.muted)),
                              const SizedBox(height: 4),
                              Text('${b['total_sessions']} ${b['total_sessions'] == 1 ? 'class' : 'classes'} from ${formatDate(b['start_date'])}', style: const TextStyle(color: AppColors.muted)),
                              if (other != null) ...[
                                const SizedBox(height: 4),
                                Text('${_isTutor ? 'Parent' : 'Tutor'}: ${other['name']}'),
                              ],
                              if (child != null) ...[
                                const SizedBox(height: 4),
                                Text('Student: ${[child['name'], child['grade']].where((x) => x != null && '$x'.isNotEmpty).join(', ')}'),
                              ],
                              if ((b['address']?.toString() ?? '').isNotEmpty) ...[
                                const SizedBox(height: 4),
                                Text('Address: ${b['address']}'),
                                if (_isTutor && b['lat'] != null)
                                  TextButton.icon(
                                    onPressed: () => launchUrl(
                                      Uri.https('www.google.com', '/maps/search/', {'api': '1', 'query': '${b['lat']},${b['lng']}'}),
                                      mode: LaunchMode.externalApplication,
                                    ),
                                    icon: const Icon(Icons.directions_outlined, size: 18),
                                    label: const Text('Open in Maps'),
                                  ),
                              ],
                              if ((b['notes']?.toString() ?? '').isNotEmpty) ...[
                                const SizedBox(height: 4),
                                Text('Notes: ${b['notes']}'),
                              ],
                              const SizedBox(height: 12),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  if (_isTutor && status == 'requested') ...[
                                    FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(110, 40)), onPressed: () => _respond(true), child: const Text('Accept')),
                                    OutlinedButton(style: OutlinedButton.styleFrom(minimumSize: const Size(110, 40)), onPressed: () => _respond(false), child: const Text('Decline')),
                                  ],
                                  if (_isTutor && b['mode'] == 'online' && status == 'accepted')
                                    OutlinedButton.icon(
                                      style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40)),
                                      onPressed: _shareLink,
                                      icon: const Icon(Icons.link, size: 18),
                                      label: Text(meetingLink.isEmpty ? 'Add link' : 'Edit link'),
                                    ),
                                  if (meetingLink.isNotEmpty)
                                    FilledButton.icon(
                                      style: FilledButton.styleFrom(minimumSize: const Size(140, 40)),
                                      onPressed: () => launchUrl(Uri.parse(meetingLink), mode: LaunchMode.externalApplication),
                                      icon: const Icon(Icons.videocam, size: 18),
                                      label: const Text('Join online'),
                                    ),
                                  if (canReview)
                                    OutlinedButton.icon(
                                      style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40)),
                                      onPressed: _reviewBooking,
                                      icon: const Icon(Icons.star_outline, size: 18),
                                      label: const Text('Review'),
                                    ),
                                  if (status == 'requested' || status == 'accepted')
                                    OutlinedButton(
                                      style: OutlinedButton.styleFrom(minimumSize: const Size(100, 40), foregroundColor: AppColors.bad),
                                      onPressed: _cancel,
                                      child: const Text('Cancel'),
                                    ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      const SectionHeader('Sessions'),
                      const SizedBox(height: 8),
                      ..._sessions.map((s) {
                        final sid = (s['id'] as num).toInt();
                        final sStatus = s['status']?.toString() ?? 'scheduled';
                        final otp = s['start_otp']?.toString();
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Card(
                            child: Padding(
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Text('${formatDate(s['date'])} · ${b['time'] ?? ''}', style: const TextStyle(fontWeight: FontWeight.w700)),
                                      ),
                                      StatusBadge(sStatus),
                                    ],
                                  ),
                                  if (!_isTutor && b['mode'] == 'offline' && (sStatus == 'scheduled' || sStatus == 'on_the_way') && otp != null) ...[
                                    const SizedBox(height: 6),
                                    Text('Start code: $otp', style: const TextStyle(color: AppColors.primary, fontWeight: FontWeight.w800)),
                                  ],
                                  if (_isTutor && (sStatus == 'scheduled' || sStatus == 'on_the_way' || sStatus == 'in_progress')) ...[
                                    const SizedBox(height: 10),
                                    Wrap(
                                      spacing: 8,
                                      runSpacing: 6,
                                      children: [
                                        if (sStatus == 'scheduled' && b['mode'] == 'offline')
                                          OutlinedButton(style: OutlinedButton.styleFrom(minimumSize: const Size(0, 36)), onPressed: () => _sessionAction(sid, 'on-the-way'), child: const Text("I'm on the way")),
                                        if (sStatus == 'scheduled' || sStatus == 'on_the_way')
                                          FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(0, 36)), onPressed: () => b['mode'] == 'offline' ? _startWithOtp(sid) : _sessionAction(sid, 'start'), child: const Text('Start')),
                                        if (sStatus == 'in_progress')
                                          FilledButton(style: FilledButton.styleFrom(minimumSize: const Size(0, 36), backgroundColor: AppColors.ok), onPressed: () => _sessionAction(sid, 'complete'), child: const Text('Complete')),
                                        if (sStatus == 'scheduled')
                                          OutlinedButton(style: OutlinedButton.styleFrom(minimumSize: const Size(0, 36)), onPressed: () => _sessionAction(sid, 'attendance', {'status': 'student_absent'}), child: const Text('Student absent')),
                                      ],
                                    ),
                                  ] else if (!_isTutor && sStatus == 'scheduled' && '${s['date']}'.compareTo(todayIST()) <= 0) ...[
                                    const SizedBox(height: 8),
                                    TextButton(
                                      onPressed: () => _sessionAction(sid, 'report-absent'),
                                      child: const Text("Report tutor didn't come"),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                          ),
                        );
                      }),
                    ],
                  ),
                ),
                // Chat tab
                Column(
                  children: [
                    Expanded(
                      child: _messages.isEmpty
                          ? const EmptyState(icon: Icons.chat_bubble_outline, title: 'No messages yet', subtitle: 'Phone numbers & emails are hidden automatically.')
                          : ListView.builder(
                              padding: const EdgeInsets.all(16),
                              itemCount: _messages.length,
                              itemBuilder: (_, i) {
                                final m = _messages[i];
                                final mine = m['sender_id'] == widget.auth.user?['id'];
                                return Align(
                                  alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
                                  child: Container(
                                    margin: const EdgeInsets.only(bottom: 8),
                                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                                    decoration: BoxDecoration(
                                      color: mine ? AppColors.primary : AppColors.surface,
                                      borderRadius: BorderRadius.circular(14),
                                      border: mine ? null : Border.all(color: AppColors.border),
                                    ),
                                    child: Text(m['body']?.toString() ?? '', style: TextStyle(color: mine ? Colors.white : AppColors.ink)),
                                  ),
                                );
                              },
                            ),
                    ),
                    SafeArea(
                      top: false,
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Row(
                          children: [
                            Expanded(
                              child: TextField(controller: _msgCtrl, decoration: const InputDecoration(hintText: 'Message...'), onSubmitted: (_) => _sendMessage()),
                            ),
                            const SizedBox(width: 8),
                            IconButton.filled(onPressed: _sendMessage, icon: const Icon(Icons.send)),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
                // Progress & Homework tab
                ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    SectionHeader(
                      'Progress reports',
                      actionLabel: _isTutor ? '+ Add' : null,
                      onAction: _isTutor ? _addProgress : null,
                    ),
                    const SizedBox(height: 8),
                    if (_progress.isEmpty)
                      const Text('No progress reports yet.', style: TextStyle(color: AppColors.muted))
                    else
                      ..._progress.map((p) => Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Card(
                              child: ListTile(
                                title: Text(p['topics']?.toString() ?? 'Report', style: const TextStyle(fontWeight: FontWeight.w700)),
                                subtitle: Text([if (p['understanding'] != null) 'Understanding ${p['understanding']}/5', if (p['notes'] != null) p['notes']].join(' · ')),
                              ),
                            ),
                          )),
                    const SizedBox(height: 20),
                    SectionHeader(
                      'Homework',
                      actionLabel: _isTutor ? '+ Assign' : null,
                      onAction: _isTutor ? _addHomework : null,
                    ),
                    const SizedBox(height: 8),
                    if (_homework.isEmpty)
                      const Text('No homework assigned yet.', style: TextStyle(color: AppColors.muted))
                    else
                      ..._homework.map((h) {
                        final hid = (h['id'] as num).toInt();
                        final hStatus = h['status']?.toString() ?? 'assigned';
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Card(
                            child: ListTile(
                              title: Text(h['title']?.toString() ?? 'Homework', style: const TextStyle(fontWeight: FontWeight.w700)),
                              subtitle: Text([if (h['details'] != null) h['details'], if (h['due_date'] != null) 'Due ${formatDate(h['due_date'])}'].join(' · ')),
                              trailing: !_isTutor && hStatus == 'assigned'
                                  ? TextButton(onPressed: () => _updateHomework(hid, 'done'), child: const Text('Mark done'))
                                  : _isTutor && hStatus == 'done'
                                      ? TextButton(onPressed: () => _updateHomework(hid, 'reviewed'), child: const Text('Review'))
                                      : StatusBadge(hStatus),
                            ),
                          ),
                        );
                      }),
                  ],
                ),
              ],
            ),
    );
  }
}
