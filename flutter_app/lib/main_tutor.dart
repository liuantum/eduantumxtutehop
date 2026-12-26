import 'package:flutter/material.dart';
import 'core/config.dart';
import 'main.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  AppConfig.portal = 'tutor';
  runApp(const TutehopApp());
}
