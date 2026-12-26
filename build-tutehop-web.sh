#!/bin/sh
set -eu
cd "$(dirname "$0")/flutter_app"
flutter build web --release --no-web-resources-cdn --base-href /tutehop/ --target lib/main_web.dart
cd build/web
COPYFILE_DISABLE=1 tar -czf ../../../tutehop-web.tar.gz index.html flutter.js flutter_bootstrap.js flutter_service_worker.js main.dart.js version.json assets canvaskit/canvaskit.js canvaskit/canvaskit.wasm canvaskit/chromium/canvaskit.js canvaskit/chromium/canvaskit.wasm
