package org.stuvvion.einvoicing_app.core.time

import kotlin.time.Clock

internal fun nowMillis(): Long = Clock.System.now().toEpochMilliseconds()
