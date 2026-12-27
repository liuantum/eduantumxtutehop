import 'dart:async';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'package:web/web.dart' as web;

const bool browserFeatures = true;

/// Asks the browser for the device's position. Throws a readable message when it is refused or unavailable.
Future<({double lat, double lng})> currentPosition() {
  final done = Completer<({double lat, double lng})>();
  web.window.navigator.geolocation.getCurrentPosition(
    (web.GeolocationPosition p) {
      done.complete((lat: p.coords.latitude, lng: p.coords.longitude));
    }.toJS,
    (web.GeolocationPositionError e) {
      done.completeError(e.code == 1
          ? 'Location permission was refused. Search for your area instead.'
          : 'Could not find your location. Search for your area instead.');
    }.toJS,
    web.PositionOptions(enableHighAccuracy: true, timeout: 15000, maximumAge: 60000),
  );
  return done.future;
}

@JS('Razorpay')
extension type _Razorpay._(JSObject _) implements JSObject {
  external factory _Razorpay(JSObject options);
  external void open();
}

Future<void>? _checkoutScript;

Future<void> _loadCheckout() => _checkoutScript ??= () {
      final done = Completer<void>();
      final script = web.HTMLScriptElement()
        ..src = 'https://checkout.razorpay.com/v1/checkout.js'
        ..async = true;
      script.onload = ((web.Event _) => done.complete()).toJS;
      script.onerror = ((JSAny? _) {
        _checkoutScript = null;
        script.remove();
        done.completeError('Could not open the payment page. Check your connection and try again.');
      }).toJS;
      web.document.head!.append(script);
      return done.future;
    }();

/// Opens Razorpay Checkout. Returns the ids and signature to verify on the server, or null when it was closed unpaid.
/// A failed attempt keeps Checkout open so the customer can try another method.
Future<Map<String, String>?> openRazorpay(Map<String, Object?> options) async {
  await _loadCheckout();
  final done = Completer<Map<String, String>?>();
  final js = options.jsify()! as JSObject;
  js['handler'] = (JSObject r) {
    String field(String k) => (r[k] as JSString?)?.toDart ?? '';
    if (!done.isCompleted) {
      done.complete({
        for (final k in ['razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature']) k: field(k),
      });
    }
  }.toJS;
  js['modal'] = JSObject()
    ..['ondismiss'] = () {
      if (!done.isCompleted) done.complete(null);
    }.toJS;
  _Razorpay(js).open();
  return done.future;
}
