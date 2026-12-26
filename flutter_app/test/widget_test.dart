import 'package:flutter_test/flutter_test.dart';
import 'package:tutehop_flutter/main.dart';

void main() {
  testWidgets('TutehopApp builds without crashing', (WidgetTester tester) async {
    await tester.pumpWidget(const TutehopApp());
    expect(find.byType(TutehopApp), findsOneWidget);
  });
}
