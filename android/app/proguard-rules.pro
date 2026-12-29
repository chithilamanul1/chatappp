# Preserve Capacitor bridge interfaces while obfuscating release code
-keepattributes *Annotation*
-keep public class com.getcapacitor.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-dontwarn com.getcapacitor.**
