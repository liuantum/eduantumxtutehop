import 'package:flutter/material.dart';
import '../../core/auth_state.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import 'tutor_detail_screen.dart';

class FindTutorsScreen extends StatefulWidget {
  final AuthState auth;

  const FindTutorsScreen({super.key, required this.auth});

  @override
  State<FindTutorsScreen> createState() => _FindTutorsScreenState();
}

class _FindTutorsScreenState extends State<FindTutorsScreen> {
  String _mode = 'online'; // online | offline
  String _category = '';
  List<Map<String, dynamic>> _tutors = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _search();
  }

  Future<void> _search() async {
    setState(() => _loading = true);
    try {
      final query = <String, dynamic>{
        'mode': _mode,
        if (_category.isNotEmpty) 'category': _category,
        // Default Koramangala demo coordinates when searching nearby home tutors.
        if (_mode == 'offline') 'lat': '12.9352',
        if (_mode == 'offline') 'lng': '77.6245',
      };
      final res = await widget.auth.api.get('/tutors', query: query);
      setState(() => _tutors = List<Map<String, dynamic>>.from(res['items'] ?? []));
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Find Tutors')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
            child: SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'online', icon: Icon(Icons.videocam_outlined), label: Text('Online')),
                ButtonSegment(value: 'offline', icon: Icon(Icons.home_outlined), label: Text('Home (3 km)')),
              ],
              selected: {_mode},
              onSelectionChanged: (s) {
                setState(() => _mode = s.first);
                _search();
              },
            ),
          ),
          SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: const Text('All'),
                    selected: _category.isEmpty,
                    onSelected: (_) {
                      setState(() => _category = '');
                      _search();
                    },
                  ),
                ),
                ...widget.auth.categories.take(12).map((c) {
                  final slug = c['slug']?.toString() ?? '';
                  return Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(c['name']?.toString() ?? slug),
                      selected: _category == slug,
                      onSelected: (_) {
                        setState(() => _category = slug);
                        _search();
                      },
                    ),
                  );
                }),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _tutors.isEmpty
                    ? const EmptyState(icon: Icons.search_off, title: 'No tutors found', subtitle: 'Try switching mode or clearing the subject filter.')
                    : RefreshIndicator(
                        onRefresh: _search,
                        child: ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: _tutors.length,
                          separatorBuilder: (_, _) => const SizedBox(height: 10),
                          itemBuilder: (_, i) {
                            final t = _tutors[i];
                            final id = (t['id'] ?? t['user_id']) as num;
                            final verified = t['verified_badge'] == true;
                            final cats = (t['categories'] is List)
                                ? (t['categories'] as List).map((e) => widget.auth.categoryName(e.toString())).join(', ')
                                : '';
                            return Card(
                              child: ListTile(
                                leading: CircleAvatar(
                                  backgroundColor: AppColors.primarySoft,
                                  child: Text(initials(t['name']?.toString()), style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.primary)),
                                ),
                                title: Row(
                                  children: [
                                    Expanded(child: Text(t['name']?.toString() ?? 'Tutor', style: const TextStyle(fontWeight: FontWeight.w700))),
                                    if (verified) const Icon(Icons.verified, size: 16, color: AppColors.ok),
                                  ],
                                ),
                                subtitle: Text('$cats\n${formatRs(t['rate_per_session'] ?? 0)} / hr${t['distance_km'] != null ? ' · ${t['distance_km']} km' : ''}'),
                                isThreeLine: true,
                                trailing: const Icon(Icons.chevron_right),
                                onTap: () => Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder: (_) => TutorDetailScreen(auth: widget.auth, tutorId: id.toInt(), defaultMode: _mode),
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
                      ),
          ),
        ],
      ),
    );
  }
}
