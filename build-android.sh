#!/bin/sh
# Builds the signed parent and tutor Android apps and puts them on the website.
# Needs Flutter, the Android SDK and the release key (see flutter_app/android/app/build.gradle.kts).
# Raise the version in flutter_app/pubspec.yaml first: phones only update to a higher build number.
set -eu
cd "$(dirname "$0")"
root=$PWD
out=$root/tutehop-web/downloads
if [ ! -f "${TUTEHOP_KEY_PROPERTIES:-$root/flutter_app/android/key.properties}" ]; then
  echo "Release key not found. Set TUTEHOP_KEY_PROPERTIES to the path of key.properties." >&2
  exit 1
fi
mkdir -p "$out"
cd flutter_app
for role in parent tutor; do
  flutter build apk --release --flavor "$role" --target "lib/main_$role.dart" --target-platform android-arm,android-arm64
  cp "build/app/outputs/flutter-apk/app-$role-release.apk" "$out/tutehop-$role.apk"
done
cd "$root"
node -e '
const fs = require("fs"), crypto = require("crypto");
const version = fs.readFileSync("flutter_app/pubspec.yaml", "utf8").match(/^version:\s*([^+\s]+)/m)[1];
const apps = {};
for (const role of ["parent", "tutor"]) {
  const file = fs.readFileSync(`tutehop-web/downloads/tutehop-${role}.apk`);
  apps[role] = { version, bytes: file.length, sha256: crypto.createHash("sha256").update(file).digest("hex") };
}
fs.writeFileSync("tutehop-web/downloads/apps.json", JSON.stringify(apps, null, 2) + "\n");
'
