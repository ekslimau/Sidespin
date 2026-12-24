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

GENERATED=app/src/main/java/dev/ytplayer/app/generated
mkdir -p "$GENERATED" app/src/main/jniLibs/arm64-v8a
export WRY_ANDROID_PACKAGE=dev.ytplayer.app WRY_ANDROID_LIBRARY=ytplayer
export WRY_ANDROID_KOTLIN_FILES_OUT_DIR=$(cygpath -m "$PWD/$GENERATED")
# A hidden WebView is paused, which stops the song. It stays awake only while PlayerService runs.
export WRY_RUSTWEBVIEW_CLASS_EXTENSION='
    override fun onWindowVisibilityChanged(visibility: Int) {
        super.onWindowVisibilityChanged(if (PlayerService.keepAwake()) android.view.View.VISIBLE else visibility)
    }

    override fun onPause() {
        if (!PlayerService.keepAwake()) super.onPause()
    }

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
cp "${CARGO_TARGET_DIR:-target}/aarch64-linux-android/release/libytplayer.so" app/src/main/jniLibs/arm64-v8a/
# Java cannot open its internal socket in a TEMP folder with a short 8.3 name (ADMINI~1).
mkdir -p "$TOOLS/tmp"
export JAVA_TOOL_OPTIONS="-Djdk.net.unixdomain.tmpdir=$TOOLS/tmp"
"$TOOLS/gradle-8.11.1/bin/gradle" --console=plain -q "assemble${1:-Release}"
ls -l app/build/outputs/apk/*/*.apk
