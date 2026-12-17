# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# React Native TurboModules & Codegen JNI bindings
-keep,allowobfuscation @interface com.facebook.proguard.annotations.DoNotStrip
-keep @com.facebook.proguard.annotations.DoNotStrip class *
-keepclassmembers class * {
    @com.facebook.proguard.annotations.DoNotStrip *;
}

# Local P2P TurboModule & Fabric ViewManager
-keep class com.assignmentapp.p2p.** { *; }
-keep class com.facebook.react.viewmanagers.LocalPeerVideoViewManagerInterface { *; }
-keep class com.facebook.react.viewmanagers.LocalPeerVideoViewManagerDelegate { *; }

# WebRTC native JNI callbacks & video/audio classes
-keep class org.webrtc.** { *; }
-dontwarn org.webrtc.**

# Java-WebSocket optional SLF4J logger
-keep class org.java_websocket.** { *; }
-dontwarn org.slf4j.**
