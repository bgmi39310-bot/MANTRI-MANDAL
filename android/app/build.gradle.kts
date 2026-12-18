plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.mantrimandal.saathi"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.mantrimandal.saathi"
        minSdk = 26          // overlay window (TYPE_APPLICATION_OVERLAY) Android 8 se
        targetSdk = 34
        versionCode = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1   // har build ka number badhta hai
        versionName = "1.0"
    }
    // Pakka signing key (GitHub Secret se): isse naya APK purane ke upar seedha install hota hai, data bacha rehta hai.
    // Secret na ho to purana debug key (tab har build alag key ka hoga).
    val ksFile = System.getenv("MM_KS_FILE")
    signingConfigs {
        if (!ksFile.isNullOrEmpty() && file(ksFile).exists()) {
            create("mm") {
                storeFile = file(ksFile); storeType = "PKCS12"; storePassword = System.getenv("MM_KS_PASS"); keyAlias = "mm"; keyPassword = System.getenv("MM_KS_PASS")
            }
        }
    }
    buildTypes {
        release { isMinifyEnabled = false }
        debug { signingConfigs.findByName("mm")?.let { signingConfig = it } }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

// Koi bahari library nahi: sirf Android ka apna code
dependencies { }
