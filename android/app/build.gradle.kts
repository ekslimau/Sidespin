import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The release key stays outside the repository. Without it, the APK is signed with the local debug key.
val signing = file(System.getenv("SIDESPIN_SIGNING") ?: "${System.getProperty("user.home")}/android-tools/sidespin-signing/signing.properties")

// One version for both halves: the update check in Rust compares it with the releases.
val version = Regex("""(?m)^version = "(.+)"""").find(file("../Cargo.toml").readText())!!.groupValues[1].replace('+', '.')

android {
    namespace = "dev.sidespin.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "dev.sidespin.app"
        minSdk = 26
        targetSdk = 34
        versionCode = 13
        versionName = version
        ndk { abiFilters += "arm64-v8a" }
    }
    buildFeatures { buildConfig = true }
    if (signing.exists()) signingConfigs.create("release") {
        val p = Properties().apply { signing.inputStream().use { load(it) } }
        storeFile = signing.resolveSibling(p.getProperty("storeFile"))
        storePassword = p.getProperty("password")
        keyAlias = "sidespin"
        keyPassword = p.getProperty("password")
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.lifecycle:lifecycle-process:2.8.7")
}
