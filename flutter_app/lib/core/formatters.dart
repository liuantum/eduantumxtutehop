import 'package:intl/intl.dart';

final _inrInt = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);
final _inrDec = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 2);

String formatRs(dynamic paise) {
  final p = (paise is num) ? paise : num.tryParse(paise?.toString() ?? '0') ?? 0;
  final r = p / 100.0;
  return r == r.truncateToDouble() ? _inrInt.format(r) : _inrDec.format(r);
}

String formatDate(dynamic raw) {
  if (raw == null || raw.toString().isEmpty) return '';
  try {
    final dt = raw is num
        ? DateTime.fromMillisecondsSinceEpoch((raw * 1000).toInt())
        : DateTime.parse(raw.toString());
    return DateFormat('d MMM y').format(dt);
  } catch (_) {
    return raw.toString();
  }
}

String formatDateTime(dynamic ts) {
  if (ts == null) return '';
  try {
    final dt = ts is num
        ? DateTime.fromMillisecondsSinceEpoch((ts * 1000).toInt())
        : DateTime.parse(ts.toString());
    return DateFormat('d MMM, h:mm a').format(dt);
  } catch (_) {
    return ts.toString();
  }
}

String initials(String? name) {
  final parts = (name ?? '?').trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
  if (parts.isEmpty) return '?';
  return parts.take(2).map((p) => p[0].toUpperCase()).join();
}

String titleStatus(String? s) {
  if (s == null || s.isEmpty) return '';
  return s.replaceAll('_', ' ');
}

String modeLabel(Object? mode) => mode == 'offline' ? 'At home' : 'Online';

/// Today's date in India as YYYY-MM-DD. The server schedules every class in India time.
String todayIST() => DateFormat('yyyy-MM-dd').format(DateTime.now().toUtc().add(const Duration(hours: 5, minutes: 30)));
