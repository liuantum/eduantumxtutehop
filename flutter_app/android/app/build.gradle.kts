import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Release signing. key.properties and the keystore stay out of the repository.
// TUTEHOP_KEY_PROPERTIES can point to the file; otherwise android/key.properties is used.
val keyFile = System.getenv("TUTEHOP_KEY_PROPERTIES")?.let { File(it) } ?: rootProject.file("key.properties")
val keys = Properties().apply { if (keyFile.exists()) keyFile.inputStream().use { load(it) } }

android {
    namespace = "com.eduantum.tutehop.tutehop_flutter"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        applicationId = "com.eduantum.tutehop"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    flavorDimensions += "portal"
    productFlavors {
        create("parent") {
            dimension = "portal"
            applicationId = "com.eduantum.tutehop.parent"
            resValue("string", "app_name", "Tutehop Parent")
        }
        create("tutor") {
            dimension = "portal"
            applicationId = "com.eduantum.tutehop.tutor"
            resValue("string", "app_name", "Tutehop Tutor")
        }
    }

    buildFeatures {
        resValues = true
    }

    // Plugins bring x86_64 libraries even when Flutter isn't built for x86_64, and the app would crash on such devices.
    if ((findProperty("target-platform") as String?)?.contains("android-x64") == false) {
        packaging.jniLibs.excludes += "lib/x86_64/**"
    }

    signingConfigs {
        if (keyFile.exists()) {
            create("release") {
                storeFile = File(keyFile.parentFile, keys.getProperty("storeFile"))
                storePassword = keys.getProperty("storePassword")
                keyAlias = keys.getProperty("keyAlias")
                keyPassword = keys.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            // Without the release key the build stays unsigned, so a debug-signed app can't be published by mistake.
            signingConfig = signingConfigs.findByName("release")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
