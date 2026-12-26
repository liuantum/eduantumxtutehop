import 'package:flutter/material.dart';
import '../core/auth_state.dart';
import '../core/formatters.dart';
import '../core/widgets.dart';

class CommunityScreen extends StatefulWidget {
  final AuthState auth;

  const CommunityScreen({super.key, required this.auth});

  @override
  State<CommunityScreen> createState() => _CommunityScreenState();
}

class _CommunityScreenState extends State<CommunityScreen> {
  List<Map<String, dynamic>> _groups = [];
  bool _loading = true;
  final _searchCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await widget.auth.api.get('/groups', query: {'q': _searchCtrl.text.trim()});
      setState(() => _groups = List<Map<String, dynamic>>.from(res['items'] ?? []));
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Community Groups')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
            child: TextField(
              controller: _searchCtrl,
              decoration: InputDecoration(
                hintText: 'Search apartment or subject...',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: IconButton(icon: const Icon(Icons.arrow_forward), onPressed: _load),
              ),
              onSubmitted: (_) => _load(),
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _groups.isEmpty
                    ? const EmptyState(icon: Icons.groups_outlined, title: 'No community groups found')
                    : RefreshIndicator(
                        onRefresh: _load,
                        child: ListView.separated(
                          padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
                          itemCount: _groups.length,
                          separatorBuilder: (_, _) => const SizedBox(height: 10),
                          itemBuilder: (_, i) {
                            final g = _groups[i];
                            return Card(
                              child: ListTile(
                                title: Text(g['title']?.toString() ?? 'Group', style: const TextStyle(fontWeight: FontWeight.w700)),
                                subtitle: Text(
                                  '${g['apartment'] ?? ''} · ${g['members'] ?? 0}/${g['max_seats'] ?? 0} seats · ${formatRs(g['fee_per_child'] ?? 0)}',
                                ),
                                trailing: StatusBadge(g['status']?.toString() ?? 'open'),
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
