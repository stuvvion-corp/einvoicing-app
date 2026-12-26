package org.stuvvion.einvoicing_app

import kotlinx.coroutines.test.runTest
import org.stuvvion.einvoicing_app.features.sri.SriConsult
import org.stuvvion.einvoicing_app.features.sri.SriCredential
import org.stuvvion.einvoicing_app.features.sri.SriPage
import org.stuvvion.einvoicing_app.features.sri.SriResult
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertTrue

class SriConsultTest {
    private class Page(private vararg val answers: String?) : SriPage {
        var script = ""
        private var next = 0
        override suspend fun eval(script: String): String? { this.script = script; return answers.getOrNull(next++) }
    }
    private suspend fun run(page: SriPage) = SriConsult.run(page, "1790000001001", 2026, 3, SriCredential("cla\"ve</script>"), "1")

    @Test fun `espera hasta tener claves y descarta lo que no lo es`() = runTest {
        val key = "1".repeat(49)
        val page = Page("", null, """{"keys":["$key","123"]}""")
        assertEquals(listOf(key), assertIs<SriResult.Keys>(run(page)).accessKeys)
        assertTrue("https://srienlinea.sri.gob.ec" in page.script)
        assertTrue("cla\\\"ve" in page.script) // la clave va escapada
    }

    @Test fun `errores y tiempo agotado`() = runTest {
        assertEquals("login", assertIs<SriResult.Failed>(run(Page("""{"error":"login"}"""))).code)
        assertEquals("layout", assertIs<SriResult.Failed>(run(Page("basura"))).code)
        assertEquals("timeout", assertIs<SriResult.Failed>(run(Page())).code)
    }
}
