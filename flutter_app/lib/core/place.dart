import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'platform/platform.dart';
import 'theme.dart';

/// A point on the map with a readable address.
class Place {
  final double lat;
  final double lng;
  final String address;

  const Place(this.lat, this.lng, this.address);

  static const key = 'tutehop_place';

  /// The parent's last chosen home location, kept on this device only.
  static Future<Place?> saved() async {
    final raw = (await SharedPreferences.getInstance()).getString(key);
    if (raw == null) return null;
    final j = jsonDecode(raw) as Map<String, dynamic>;
    return Place((j['lat'] as num).toDouble(), (j['lng'] as num).toDouble(), j['address'] as String);
  }

  Future<void> save() async =>
      (await SharedPreferences.getInstance()).setString(key, jsonEncode({'lat': lat, 'lng': lng, 'address': address}));

  static Future<dynamic> _nominatim(String path, Map<String, String> query) async {
    final res = await http.get(
      Uri.https('nominatim.openstreetmap.org', path, {'format': 'jsonv2', 'accept-language': 'en', ...query}),
      headers: browserFeatures ? null : {'User-Agent': 'TutehopApp/1.0'},
    );
    if (res.statusCode != 200) throw 'Address search is not available right now. Please try again.';
    return jsonDecode(utf8.decode(res.bodyBytes));
  }

  static Future<List<Place>> search(String text) async {
    final list = await _nominatim('/search', {'q': text, 'countrycodes': 'in', 'limit': '6'}) as List;
    return [
      for (final r in list)
        Place(double.parse(r['lat'].toString()), double.parse(r['lon'].toString()), r['display_name'].toString()),
    ];
  }

  static Future<Place> here() async {
    final p = await currentPosition();
    var address = 'My current location';
    try {
      final r = await _nominatim('/reverse', {'lat': '${p.lat}', 'lon': '${p.lng}'});
      address = r['display_name']?.toString() ?? address;
    } catch (_) {
      // The position is enough to search; the address can be typed.
    }
    return Place(p.lat, p.lng, address);
  }
}

/// Lets the user pick a place by searching for an area or using the device's location.
Future<Place?> pickPlace(BuildContext context, {String title = 'Your location'}) => showModalBottomSheet<Place>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _PlaceSheet(title: title),
    );

class _PlaceSheet extends StatefulWidget {
  final String title;

  const _PlaceSheet({required this.title});

  @override
  State<_PlaceSheet> createState() => _PlaceSheetState();
}

class _PlaceSheetState extends State<_PlaceSheet> {
  final _ctrl = TextEditingController();
  List<Place> _results = [];
  bool _busy = false;
  String? _message;

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await action();
    } catch (e) {
      _message = e is http.ClientException ? 'Address search is not available right now. Please try again.' : e.toString();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _search() async {
    final text = _ctrl.text.trim();
    if (text.length < 3 || _busy) return;
    await _run(() async {
      _results = await Place.search(text);
      if (_results.isEmpty) _message = 'Nothing found. Try the area and city, e.g. "Koramangala, Bengaluru".';
    });
  }

  Future<void> _useHere() => _run(() async {
        final p = await Place.here();
        if (mounted) Navigator.pop(context, p);
      });

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(context).viewInsets.bottom + 20),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(widget.title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 14),
              TextField(
                controller: _ctrl,
                textInputAction: TextInputAction.search,
                onSubmitted: (_) => _search(),
                decoration: const InputDecoration(labelText: 'Area, street or apartment'),
              ),
              const SizedBox(height: 10),
              FilledButton.icon(
                onPressed: _busy ? null : _search,
                icon: const Icon(Icons.search, size: 18),
                label: Text(_busy ? 'Please wait...' : 'Search address'),
              ),
              if (browserFeatures) ...[
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: _busy ? null : _useHere,
                  icon: const Icon(Icons.my_location, size: 18),
                  label: const Text('Use my current location'),
                ),
              ],
              if (_message != null) ...[
                const SizedBox(height: 12),
                Text(_message!, style: const TextStyle(color: AppColors.bad)),
              ],
              ..._results.map((p) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.place_outlined),
                    title: Text(p.address, maxLines: 2, overflow: TextOverflow.ellipsis),
                    onTap: () => Navigator.pop(context, p),
                  )),
              if (_results.isNotEmpty)
                const Text('Addresses © OpenStreetMap contributors', style: TextStyle(fontSize: 11, color: AppColors.muted)),
            ],
          ),
        ),
      ),
    );
  }
}
