import 'dart:convert';
import 'dart:typed_data';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'config.dart';

class ApiException implements Exception {
  final int statusCode;
  final String message;

  ApiException(this.statusCode, this.message);

  @override
  String toString() => message;
}

/// REST client that talks to the existing Tutehop Express backend,
/// maintaining session cookies and the required CSRF headers.
class ApiClient {
  static const String _cookieKey = 'tutehop_cookie';

  final String baseUrl;
  String? _activePortal;
  String _cookieHeader = '';
  final http.Client _http = http.Client();

  ApiClient({String? baseUrl, String? portal})
      : baseUrl = (baseUrl ?? AppConfig.baseUrl).replaceAll(RegExp(r'/+$'), ''),
        _activePortal = (portal ?? AppConfig.portal).isEmpty ? null : (portal ?? AppConfig.portal);

  String? get portal => _activePortal;
  set portal(String? value) {
    _activePortal = (value == null || value.isEmpty) ? null : value;
  }

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _cookieHeader = prefs.getString(_cookieKey) ?? '';
  }

  Future<void> clearSession() async {
    _cookieHeader = '';
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_cookieKey);
  }

  Map<String, String> _headers({bool json = false}) {
    final h = <String, String>{
      'X-Requested-With': 'tutehop',
    };
    if (_activePortal != null && _activePortal!.isNotEmpty) {
      h['X-Tutehop-App'] = _activePortal!;
    }
    if (_cookieHeader.isNotEmpty) {
      h['Cookie'] = _cookieHeader;
    }
    if (json) {
      h['Content-Type'] = 'application/json';
    }
    return h;
  }

  Future<void> _saveCookies(http.BaseResponse res) async {
    final raw = res.headers['set-cookie'];
    if (raw == null || raw.isEmpty) return;

    final map = <String, String>{};
    if (_cookieHeader.isNotEmpty) {
      for (final part in _cookieHeader.split(';')) {
        final idx = part.indexOf('=');
        if (idx > 0) {
          map[part.substring(0, idx).trim()] = part.substring(idx + 1).trim();
        }
      }
    }

    // Parse multiple Set-Cookie headers separated by commas (ignoring Expires dates).
    final entries = raw.split(RegExp(r',(?=\s*[A-Za-z0-9_.-]+=)'));
    for (final entry in entries) {
      final pair = entry.split(';').first.trim();
      final idx = pair.indexOf('=');
      if (idx > 0) {
        final name = pair.substring(0, idx).trim();
        final value = pair.substring(idx + 1).trim();
        if (value.isEmpty) {
          map.remove(name);
        } else {
          map[name] = value;
        }
      }
    }

    _cookieHeader = map.entries.map((e) => '${e.key}=${e.value}').join('; ');
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_cookieKey, _cookieHeader);
  }

  Uri _uri(String path, [Map<String, dynamic>? query]) {
    final cleanQuery = query?.entries
        .where((e) => e.value != null && e.value.toString().isNotEmpty)
        .map((e) => MapEntry(e.key, e.value.toString()));
    return Uri.parse('$baseUrl/api$path').replace(
      queryParameters: cleanQuery == null || cleanQuery.isEmpty
          ? null
          : Map.fromEntries(cleanQuery),
    );
  }

  Future<Map<String, dynamic>> _handle(http.Response res) async {
    await _saveCookies(res);
    Map<String, dynamic> data = {};
    if (res.body.isNotEmpty) {
      try {
        final decoded = jsonDecode(res.body);
        if (decoded is Map<String, dynamic>) {
          data = decoded;
        } else {
          data = {'data': decoded};
        }
      } catch (_) {
        // Non-JSON response
      }
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw ApiException(
        res.statusCode,
        data['error']?.toString() ?? 'Request failed (${res.statusCode})',
      );
    }
    return data;
  }

  Future<Map<String, dynamic>> get(String path, {Map<String, dynamic>? query}) async {
    final res = await _http.get(_uri(path, query), headers: _headers());
    return _handle(res);
  }

  Future<Map<String, dynamic>> post(String path, [Map<String, dynamic>? body]) async {
    final res = await _http.post(
      _uri(path),
      headers: _headers(json: true),
      body: jsonEncode(body ?? {}),
    );
    return _handle(res);
  }

  Future<Map<String, dynamic>> put(String path, [Map<String, dynamic>? body]) async {
    final res = await _http.put(
      _uri(path),
      headers: _headers(json: true),
      body: jsonEncode(body ?? {}),
    );
    return _handle(res);
  }

  Future<Map<String, dynamic>> delete(String path) async {
    final res = await _http.delete(_uri(path), headers: _headers());
    return _handle(res);
  }

  Future<Map<String, dynamic>> upload(
    String path, {
    required String field,
    required Uint8List bytes,
    required String filename,
    Map<String, String>? fields,
  }) async {
    final req = http.MultipartRequest('POST', _uri(path));
    req.headers.addAll(_headers());
    if (fields != null) req.fields.addAll(fields);
    req.files.add(http.MultipartFile.fromBytes(field, bytes, filename: filename));
    final streamed = await _http.send(req);
    final res = await http.Response.fromStream(streamed);
    return _handle(res);
  }
}
