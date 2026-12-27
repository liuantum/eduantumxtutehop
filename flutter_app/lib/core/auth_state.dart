import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api_client.dart';
import 'place.dart';

class AuthState extends ChangeNotifier {
  final ApiClient api;

  Map<String, dynamic>? user;
  List<Map<String, dynamic>> categories = [];
  Map<String, dynamic> config = {};
  bool loading = true;
  int unreadCount = 0;

  AuthState(this.api);

  bool get isLoggedIn => user != null;
  String get role => user?['role']?.toString() ?? '';
  String get name => user?['name']?.toString() ?? '';
  String get email => user?['email']?.toString() ?? '';
  int get walletBalance => (user?['wallet_balance'] as num?)?.toInt() ?? 0;

  String categoryName(String slug) {
    for (final c in categories) {
      if (c['slug'] == slug) return c['name']?.toString() ?? slug;
    }
    return slug;
  }

  Future<void> bootstrap() async {
    loading = true;
    notifyListeners();
    await api.init();
    try {
      final results = await Future.wait([
        api.get('/categories').catchError((_) => <String, dynamic>{'items': []}),
        api.get('/config').catchError((_) => <String, dynamic>{}),
        api.get('/auth/me').catchError((_) => <String, dynamic>{'user': null}),
      ]);
      categories = List<Map<String, dynamic>>.from(results[0]['items'] ?? []);
      config = results[1];
      final me = results[2]['user'];
      user = me is Map<String, dynamic> ? me : null;
      unreadCount = (user?['unread'] as num?)?.toInt() ?? 0;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> refreshMe() async {
    try {
      final res = await api.get('/auth/me');
      final me = res['user'];
      user = me is Map<String, dynamic> ? me : null;
      unreadCount = (user?['unread'] as num?)?.toInt() ?? 0;
      notifyListeners();
    } catch (_) {
      // Keep current state on transient errors
    }
  }

  Future<void> login(String loginId, String password, {String? portal}) async {
    if (portal != null) api.portal = portal;
    final res = await api.post('/auth/login', {
      'login': loginId.trim(),
      'password': password,
    });
    if (res['mfa_required'] == true) {
      throw ApiException(403, 'Admin/staff accounts require web 2-step login.');
    }
    user = res['user'] as Map<String, dynamic>;
    api.portal = user!['role']?.toString();
    notifyListeners();
  }

  Future<void> loginWithOtp(String email, String code, {String? portal}) async {
    if (portal != null) api.portal = portal;
    final res = await api.post('/auth/otp/login', {
      'email': email.trim(),
      'code': code.trim(),
    });
    user = res['user'] as Map<String, dynamic>;
    api.portal = user!['role']?.toString();
    notifyListeners();
  }

  Future<void> register({
    required String role,
    required String name,
    required String email,
    required String phone,
    required String password,
    String? referralCode,
  }) async {
    api.portal = role;
    final res = await api.post('/auth/register', {
      'role': role,
      'name': name.trim(),
      'email': email.trim(),
      'phone': phone.trim(),
      'password': password,
      if (referralCode != null && referralCode.trim().isNotEmpty)
        'referral_code': referralCode.trim(),
    });
    user = res['user'] as Map<String, dynamic>;
    notifyListeners();
  }

  Future<void> logout() async {
    try {
      await api.post('/auth/logout');
    } catch (_) {}
    await api.clearSession();
    await (await SharedPreferences.getInstance()).remove(Place.key);
    user = null;
    unreadCount = 0;
    notifyListeners();
  }
}
