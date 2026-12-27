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
      final res = await widget.auth.api.get('/groups', query: {'search': _searchCtrl.text.trim()});
      setState(() => _groups = List<Map<String, dynamic>>.from(res['items'] ?? []));
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  /// Pays the group's fee from the wallet and adds one child.
  Future<void> _join(Map<String, dynamic> g) async {
    try {
      final kids = List<Map<String, dynamic>>.from((await widget.auth.api.get('/children'))['items'] ?? []);
      if (!mounted) return;
      if (kids.isEmpty) return showSnack(context, 'Add your child first in My children', isError: true);
      final id = await showDialog<int>(
        context: context,
        builder: (ctx) => SimpleDialog(
          title: Text('Join ${g['name']} for ${formatRs(g['fee'])}?'),
          children: [
            for (final c in kids)
              SimpleDialogOption(
                onPressed: () => Navigator.pop(ctx, (c['id'] as num).toInt()),
                child: Text('Add ${c['name']} and pay from wallet'),
              ),
            SimpleDialogOption(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ],
        ),
      );
      if (id == null) return;
      await widget.auth.api.post('/groups/${g['id']}/join', {'child_id': id});
      if (mounted) showSnack(context, 'Joined ${g['name']}');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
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
                                title: Text(g['name']?.toString() ?? 'Group', style: const TextStyle(fontWeight: FontWeight.w700)),
                                subtitle: Text(
                                  '${g['apartment'] ?? ''} · ${g['member_count'] ?? 0}/${g['max_members'] ?? 0} seats · ${formatRs(g['fee'] ?? 0)}${g['schedule'] != null ? '\n${g['schedule']}' : ''}',
                                ),
                                trailing: StatusBadge(g['is_member'] == true ? 'joined' : g['status']?.toString() ?? 'open'),
                                onTap: widget.auth.role == 'parent' && g['status'] == 'open' ? () => _join(g) : null,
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
