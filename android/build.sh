#!/usr/bin/env bash
# Builds the APK; "build.sh Debug" makes one that can be tested over USB. Needs JDK 17, Gradle 8.11.1, Android SDK 35 and NDK r28 in ANDROID_TOOLS.
set -euo pipefail
cd "$(dirname "$0")"
TOOLS=$(cygpath -m "${ANDROID_TOOLS:-$HOME/android-tools}")
export JAVA_HOME=$(ls -d "$TOOLS"/jdk-17*) ANDROID_HOME="$TOOLS/sdk"
NDK="$ANDROID_HOME/ndk/28.2.13676358/toolchains/llvm/prebuilt/windows-x86_64/bin"
export CC_aarch64_linux_android="$NDK/aarch64-linux-android26-clang.cmd"
export AR_aarch64_linux_android="$NDK/llvm-ar.exe"
export CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER="$CC_aarch64_linux_android"

GENERATED=app/src/main/java/dev/sidespin/app/generated
mkdir -p "$GENERATED" app/src/main/jniLibs/arm64-v8a
export WRY_ANDROID_PACKAGE=dev.sidespin.app WRY_ANDROID_LIBRARY=sidespin
export WRY_ANDROID_KOTLIN_FILES_OUT_DIR=$(cygpath -m "$PWD/$GENERATED")
# A hidden WebView is paused, which stops the song. It keeps running only while PlayerService runs.
# The page may know that it is hidden: the song goes on, and nothing is drawn for a screen that is off.
export WRY_RUSTWEBVIEW_CLASS_EXTENSION='
    private var wantsScreenOn = false

    override fun onPause() {
        if (!PlayerService.keepAwake()) super.onPause()
    }

    // WebView keeps the screen on for every song. Only a picture needs that.
    override fun setKeepScreenOn(on: Boolean) {
        wantsScreenOn = on
        super.setKeepScreenOn(on && PlayerService.picture)
    }

    fun updateKeepScreenOn() = setKeepScreenOn(wantsScreenOn)

    fun sleepNow() {
        super.onWindowVisibilityChanged(android.view.View.GONE)
        super.onPause()
    }
'
export WRY_RUSTWEBVIEWCLIENT_CLASS_EXTENSION='
    override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
        MainActivity.onPageKilled(view.context.applicationContext, detail.didCrash())
        return true
    }
'
cargo build --release --target aarch64-linux-android
cp "${CARGO_TARGET_DIR:-target}/aarch64-linux-android/release/libsidespin.so" app/src/main/jniLibs/arm64-v8a/
# Java cannot open its internal socket in a TEMP folder with a short 8.3 name (ADMINI~1).
mkdir -p "$TOOLS/tmp"
export JAVA_TOOL_OPTIONS="-Djdk.net.unixdomain.tmpdir=$TOOLS/tmp"
"$TOOLS/gradle-8.11.1/bin/gradle" --console=plain -q "assemble${1:-Release}"
ls -l app/build/outputs/apk/*/*.apk
