import 'package:flutter/material.dart';
import 'core/api_client.dart';
import 'core/auth_state.dart';
import 'core/config.dart';
import 'core/theme.dart';
import 'screens/login_screen.dart';
import 'screens/parent/parent_shell.dart';
import 'screens/tutor/tutor_shell.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const TutehopApp());
}

class TutehopApp extends StatefulWidget {
  const TutehopApp({super.key});

  @override
  State<TutehopApp> createState() => _TutehopAppState();
}

class _TutehopAppState extends State<TutehopApp> {
  late final AuthState _auth;

  @override
  void initState() {
    super.initState();
    _auth = AuthState(ApiClient());
    _auth.bootstrap();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _auth,
      builder: (context, _) {
        Widget home;
        if (_auth.loading) {
          home = Scaffold(
            body: Center(
              child: Image.asset('assets/images/logo.png', width: 72, height: 72),
            ),
          );
        } else if (!_auth.isLoggedIn) {
          home = LoginScreen(auth: _auth);
        } else if (_auth.role == 'tutor') {
          home = TutorShell(auth: _auth);
        } else {
          home = ParentShell(auth: _auth);
        }

        return MaterialApp(
          title: AppConfig.appTitle,
          debugShowCheckedModeBanner: false,
          theme: buildTutehopTheme(),
          home: home,
        );
      },
    );
  }
}
