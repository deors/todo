# Android

Kotlin, Jetpack Compose and Room.

[Implementation specification](https://github.com/deors/todo/issues/4)

## Build and smoke test

Use JDK 17, Android SDK Platform 35 and Build Tools 35.0.0. Set JAVA_HOME and ANDROID_HOME accordingly. The wrapper downloads Gradle 8.13. Run from android/ in PowerShell.

    .\gradlew.bat :app:assembleDebug :app:testDebugUnitTest

On Linux or macOS use ./gradlew instead. The JVM test checks the empty state without an emulator. Install app/build/outputs/apk/debug/app-debug.apk on API 26 or newer to launch the Compose screen.
