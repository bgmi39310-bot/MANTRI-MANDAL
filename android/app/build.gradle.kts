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
        versionCode = 1
        versionName = "1.0"
    }
    buildTypes {
        release { isMinifyEnabled = false }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

// Koi bahari library nahi: sirf Android ka apna code
dependencies { }
