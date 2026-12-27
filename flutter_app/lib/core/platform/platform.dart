/// Browser features (location, Razorpay Checkout) with a fallback for builds that don't run in a browser.
library;

export 'platform_stub.dart' if (dart.library.js_interop) 'platform_web.dart';
