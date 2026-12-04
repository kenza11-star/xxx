#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ -z "$sdk" ]]; then
  printf 'Set ANDROID_HOME to the Android SDK directory.\n' >&2
  exit 1
fi
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
if [[ ! -f "$platform" || ! -x "$tools/aapt2" ]]; then
  printf 'Install Android SDK Platform 35 and Build Tools 35.0.0.\n' >&2
  exit 1
fi
if [[ -n "${JAVA_HOME:-}" ]]; then export PATH="$JAVA_HOME/bin:$PATH"; fi
if ! command -v javac >/dev/null; then
  printf 'Install JDK 17 or newer and add it to PATH or set JAVA_HOME.\n' >&2
  exit 1
fi

mkdir -p build-android
output="$PWD/build-android/Little-Units.apk"
work="$(mktemp -d "${TMPDIR:-/tmp}/little-units-android.XXXXXXXX")"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/res/drawable-nodpi" "$work/classes" "$work/dex"
cp public/icon-512.png "$work/res/drawable-nodpi/little_units.png"

./node_modules/.bin/vite build --mode android --outDir "$work/assets/game"
"$tools/aapt2" compile --dir "$work/res" -o "$work/resources.zip"
"$tools/aapt2" link -o "$work/unsigned.apk" -I "$platform" --manifest android/AndroidManifest.xml \
  --min-sdk-version 28 --target-sdk-version 35 --version-code "${LITTLE_UNITS_ANDROID_VERSION_CODE:-1}" \
  --version-name "$(node -p 'require("./package.json").version')" -A "$work/assets" "$work/resources.zip"
javac --release 8 -encoding UTF-8 -cp "$platform" -d "$work/classes" \
  android/src/com/littleunits/game/MainActivity.java
jar cf "$work/classes.jar" -C "$work/classes" .
"$tools/d8" --min-api 28 --lib "$platform" --output "$work/dex" "$work/classes.jar"
zip -q -j "$work/unsigned.apk" "$work/dex/classes.dex"
"$tools/zipalign" -f 4 "$work/unsigned.apk" "$work/aligned.apk"

keystore="${LITTLE_UNITS_ANDROID_KEYSTORE:-}"
alias="${LITTLE_UNITS_ANDROID_KEY_ALIAS:-littleunits}"
if [[ -z "$keystore" ]]; then
  keystore="${XDG_DATA_HOME:-"$HOME/.local/share"}/little-units/local-android.p12"
  export LITTLE_UNITS_ANDROID_KS_PASS=android
  if [[ ! -f "$keystore" ]]; then
    mkdir -p "$(dirname "$keystore")"
    (umask 077 && keytool -genkeypair -storetype PKCS12 -keystore "$keystore" -alias "$alias" \
      -storepass:env LITTLE_UNITS_ANDROID_KS_PASS -keyalg RSA -keysize 3072 -validity 10000 \
      -dname 'CN=Little Units Android, O=Little Units')
  fi
fi
: "${LITTLE_UNITS_ANDROID_KS_PASS:?Set the keystore password in the environment}"
key_args=()
if [[ -n "${LITTLE_UNITS_ANDROID_KEY_PASS:-}" ]]; then
  key_args+=(--key-pass env:LITTLE_UNITS_ANDROID_KEY_PASS)
fi
"$tools/apksigner" sign --ks "$keystore" --ks-key-alias "$alias" \
  --ks-pass env:LITTLE_UNITS_ANDROID_KS_PASS "${key_args[@]}" --out "$work/signed.apk" "$work/aligned.apk"
"$tools/apksigner" verify --verbose "$work/signed.apk"
"$tools/zipalign" -c 4 "$work/signed.apk"
install -m 0644 "$work/signed.apk" "$output"
printf '\n%s\n' "$output"
