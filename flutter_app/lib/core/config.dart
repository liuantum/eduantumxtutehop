class AppConfig {
  static const String baseUrl = String.fromEnvironment(
    'BASE_URL',
    defaultValue: 'http://10.0.2.2:3000',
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
