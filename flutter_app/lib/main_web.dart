import 'package:flutter/material.dart';
import 'core/config.dart';
import 'main.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  AppConfig.portal = Uri.base.queryParameters['portal'] == 'tutor' ? 'tutor' : 'parent';
  runApp(const TutehopApp());
}
