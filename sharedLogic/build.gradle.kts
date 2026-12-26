import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.androidMultiplatformLibrary)
    alias(libs.plugins.kotlinSerialization)
}

// La consulta al SRI es la misma en la extensión y en las apps: el script se toma de extension/sri.js al compilar.
val sriScript = tasks.register("sriScript") {
    val source = rootProject.file("extension/sri.js")
    val output = layout.buildDirectory.dir("generated/sri/kotlin")
    inputs.file(source)
    outputs.dir(output)
    doLast {
        val script = source.readText().replace("$", "\${'$'}")
        val quotes = "\"\"\""
        output.get().file("SriScript.kt").asFile.writeText(
            "package org.stuvvion.einvoicing_app.features.sri\n\ninternal val SRI_SCRIPT = $quotes$script$quotes\n",
        )
    }
}

kotlin {
    // El framework que usa Xcode lo genera sharedUI.
    iosArm64()
    iosSimulatorArm64()
    jvm()
    js {
        outputModuleName = "sharedLogic"
        browser()
        binaries.library()
        generateTypeScriptDefinitions()
        compilerOptions {
            target = "es2015"
            optIn.add("kotlin.js.ExperimentalJsExport")
        }
    }
    android {
        namespace = "org.stuvvion.einvoicing_app.sharedLogic"
        compileSdk = libs.versions.android.compileSdk.get().toInt()
        minSdk = libs.versions.android.minSdk.get().toInt()
        compilerOptions {
            jvmTarget = JvmTarget.JVM_11
        }
        androidResources {
            enable = true
        }
        withHostTest {
            isIncludeAndroidResources = true
        }
    }
    sourceSets {
        commonMain {
            kotlin.srcDir(sriScript)
        }
        commonMain.dependencies {
            implementation(libs.kotlinx.coroutines.core)
            implementation(libs.kotlinx.serialization.json)
            implementation(libs.ktor.client.core)
            implementation(libs.ktor.client.auth)
            implementation(libs.ktor.client.logging)
            implementation(libs.ktor.client.contentNegotiation)
            implementation(libs.ktor.serialization.kotlinxJson)
        }
        commonTest.dependencies {
            implementation(libs.kotlin.test)
            implementation(libs.kotlinx.coroutines.test)
            implementation(libs.ktor.client.mock)
        }
        androidMain.dependencies {
            implementation(libs.ktor.client.okhttp)
        }
        jvmMain.dependencies {
            implementation(libs.ktor.client.okhttp)
        }
        iosMain.dependencies {
            implementation(libs.ktor.client.darwin)
        }
        jsMain.dependencies {
            implementation(libs.wrappers.browser)
            implementation(libs.ktor.client.js)
        }
    }
}