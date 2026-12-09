#!/usr/bin/env bash
set -euo pipefail

AIA_FILE="${1:-ogr__10.aia}"
AI_SOURCES_DIR="${2:-/tmp/appinventor-sources}"
OUT_DIR="${3:-dist}"

if [[ ! -f "$AIA_FILE" ]]; then
  echo "ERROR: AIA file not found: $AIA_FILE" >&2
  exit 1
fi

AI_APP_DIR="$AI_SOURCES_DIR/appinventor"
RUN_LIB_DIR="$(dirname "$(find "$AI_APP_DIR" -name 'BuildServer.jar' | head -n 1)")"
if [[ -z "$RUN_LIB_DIR" || ! -d "$RUN_LIB_DIR" ]]; then
  echo "ERROR: Could not locate BuildServer.jar under $AI_APP_DIR" >&2
  exit 1
fi

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

UNPACKED="$WORK_DIR/unpacked"
mkdir -p "$UNPACKED" "$OUT_DIR" "$WORK_DIR/dex_cache"
unzip -q "$AIA_FILE" -d "$UNPACKED"

# Determine userName from package name (appinventor.ai_<user>.<project>.Screen1)
MAIN_CLASS="$(grep '^main=' "$UNPACKED/youngandroidproject/project.properties" | cut -d'=' -f2- | tr -d '\r')"
USER_NAME="$(echo "$MAIN_CLASS" | sed -n 's/^appinventor\.ai_\([^.]*\)\..*/\1/p')"
if [[ -z "$USER_NAME" ]]; then
  USER_NAME="appinventor"
fi

# Generate .yail files for every screen via headless Chromium + App Inventor Blockly
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
node "$SCRIPT_DIR/generate_yail.mjs" "$AI_APP_DIR" "$UNPACKED"

# Package .aia + .yail files into build input zip (files only; BuildServer fails on directory entries)
BUILD_ZIP="$WORK_DIR/build_input.zip"
(cd "$UNPACKED" && find . -type f | sed 's|^\./||' | zip -q -@ "$BUILD_ZIP")

# Compile .apk via MIT App Inventor BuildServer
java -Dfile.encoding=UTF-8 -Djava.awt.headless=true \
  -cp "$RUN_LIB_DIR/*" \
  com.google.appinventor.buildserver.Main \
  --childProcessRamMb 2048 \
  --inputZipFile "$BUILD_ZIP" \
  --userName "$USER_NAME" \
  --outputDir "$OUT_DIR" \
  --dexCacheDir "$WORK_DIR/dex_cache" \
  --ext apk

ls -lh "$OUT_DIR"/*.apk
#!/usr/bin/env bash
set -euo pipefail

AIA_FILE="${1:-ogr__10.aia}"
AI_SOURCES_DIR="${2:-/tmp/appinventor-sources}"
OUT_DIR="${3:-dist}"

if [[ ! -f "$AIA_FILE" ]]; then
  echo "ERROR: AIA file not found: $AIA_FILE" >&2
  exit 1
fi

AI_APP_DIR="$AI_SOURCES_DIR/appinventor"
RUN_LIB_DIR="$(dirname "$(find "$AI_APP_DIR" -name 'BuildServer.jar' | head -n 1)")"
if [[ -z "$RUN_LIB_DIR" || ! -d "$RUN_LIB_DIR" ]]; then
  echo "ERROR: Could not locate BuildServer.jar under $AI_APP_DIR" >&2
  exit 1
fi

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

UNPACKED="$WORK_DIR/unpacked"
mkdir -p "$UNPACKED" "$OUT_DIR" "$WORK_DIR/dex_cache"
unzip -q "$AIA_FILE" -d "$UNPACKED"

# Determine userName from package name (appinventor.ai_<user>.<project>.Screen1)
MAIN_CLASS="$(grep '^main=' "$UNPACKED/youngandroidproject/project.properties" | cut -d'=' -f2- | tr -d '\r')"
USER_NAME="$(echo "$MAIN_CLASS" | sed -n 's/^appinventor\.ai_\([^.]*\)\..*/\1/p')"
if [[ -z "$USER_NAME" ]]; then
  USER_NAME="appinventor"
fi

# Generate .yail files for every screen via headless Chromium + App Inventor Blockly
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
node "$SCRIPT_DIR/generate_yail.mjs" "$AI_APP_DIR" "$UNPACKED"

# Package .aia + .yail files into build input zip (files only; BuildServer fails on directory entries)
BUILD_ZIP="$WORK_DIR/build_input.zip"
(cd "$UNPACKED" && find . -type f | sed 's|^\./||' | zip -q -@ "$BUILD_ZIP")

# Compile .apk via MIT App Inventor BuildServer
java -Dfile.encoding=UTF-8 -Djava.awt.headless=true \
  -cp "$RUN_LIB_DIR/*" \
  com.google.appinventor.buildserver.Main \
  --childProcessRamMb 2048 \
  --inputZipFile "$BUILD_ZIP" \
  --userName "$USER_NAME" \
  --outputDir "$OUT_DIR" \
  --dexCacheDir "$WORK_DIR/dex_cache" \
  --ext apk

ls -lh "$OUT_DIR"/*.apk
