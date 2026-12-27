// The phone apps have no Razorpay or GPS plugin yet: they use UPI payments and the address search instead.
const bool browserFeatures = false;

Future<({double lat, double lng})> currentPosition() => throw UnsupportedError('Location is not available here');

Future<Map<String, String>?> openRazorpay(Map<String, Object?> options) =>
    throw UnsupportedError('Online payment is not available here');
