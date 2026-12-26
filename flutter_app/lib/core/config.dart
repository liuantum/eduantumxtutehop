class AppConfig {
  static String get baseUrl => const bool.fromEnvironment('dart.library.js_interop')
      ? Uri.base.origin
      : const String.fromEnvironment(
    'BASE_URL',
    defaultValue: 'https://tutehop-api-ea0k.onrender.com',
  );

  /// Override at runtime via `main_parent.dart` / `main_tutor.dart`,
  /// or via `--dart-define=PORTAL=parent|tutor`.
  static String portal = const String.fromEnvironment(
    'PORTAL',
    defaultValue: '',
  );

  static String get appTitle {
    if (portal == 'parent') return 'Tutehop Parent';
    if (portal == 'tutor') return 'Tutehop Tutor';
    return 'Tutehop';
  }
}
