#!/usr/bin/env bash
# Builds dist/casino-night.apk with the Android tools packaged by Ubuntu:
#   apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java openjdk-21-jdk-headless
# Options, as environment variables:
#   SERVER_URL    live server address. Leave it out for an app that plays offline.
#   KEYSTORE      signing key file. Updates install only if signed with the same key as before.
#   KEYSTORE_PASS its password
#   VERSION       whole number that must go up with each release
set -euo pipefail
cd "$(dirname "$0")/.."
export KEYSTORE_PASS=${KEYSTORE_PASS:-casino-night}
KEYSTORE=${KEYSTORE:-android/signing.jks} VERSION=${VERSION:-1} SERVER_URL=${SERVER_URL:-}
SDK=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
[[ -z $SERVER_URL || $SERVER_URL =~ ^https://[A-Za-z0-9./-]+$ ]] || { echo "SERVER_URL must be an https address" >&2; exit 1; }

out=dist/android
rm -rf "$out" && mkdir -p "$out"/{gen,classes,assets,res}
cp -r android/res/. "$out/res"
sed -i "s|\(name=\"server_url\"[^>]*>\)|\1$SERVER_URL|" "$out/res/values/values.xml"
if [[ -z $SERVER_URL ]]; then npm run -s preview; cp -r dist/preview "$out/assets/www"; fi

aapt package -f -m -J "$out/gen" -M android/AndroidManifest.xml -S "$out/res" -A "$out/assets" -I "$SDK" \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$VERSION" --version-name "1.$VERSION" -0 arsc -F "$out/raw.apk"
find android/java "$out/gen" -name '*.java' > "$out/sources"
javac -nowarn -source 8 -target 8 -bootclasspath "$SDK" -d "$out/classes" @"$out/sources"
dalvik-exchange --dex --min-sdk-version=24 --output="$out/classes.dex" "$out/classes"
(cd "$out" && aapt add raw.apk classes.dex > /dev/null)
zipalign -f -p 4 "$out/raw.apk" "$out/aligned.apk"

if [[ ! -f $KEYSTORE ]]; then
  keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KEYSTORE_PASS" -alias casino -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Casino Night"
fi
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASS --out dist/casino-night.apk "$out/aligned.apk"
rm -f dist/casino-night.apk.idsig
echo "Built dist/casino-night.apk"
