package org.stuvvion.einvoicing_app

interface Platform {
    val name: String
}

expect fun getPlatform(): Platform
