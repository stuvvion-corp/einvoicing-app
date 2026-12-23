package org.stuvvion.einvoicing_app.features

import io.ktor.client.engine.mock.respond
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertIs
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.coroutines.test.runTest
import org.stuvvion.einvoicing_app.core.http.ApiResult
import org.stuvvion.einvoicing_app.core.mockClient
import org.stuvvion.einvoicing_app.features.observability.InvoicingOverview
import org.stuvvion.einvoicing_app.features.observability.ObservabilityApi
import org.stuvvion.einvoicing_app.features.observability.RequestPage

class ObservabilityApiTest {
    private val json = headersOf(HttpHeaders.ContentType, "application/json")

    @Test
    fun readsTheOverviewOfThePeriod() = runTest {
        var url = ""
        val api = ObservabilityApi(mockClient { request ->
            url = request.url.toString()
            respond("""{"documents":{"total":325,"authorized":300,"rejected":17,"failed":1,"inProgress":7,"authorizationRate":94.6},"previous":{"total":0,"authorized":0,"rejected":0,"failed":0,"inProgress":0,"authorizationRate":null},"authorizationTime":{"p50Seconds":6,"p95Seconds":41},"series":[],"rejections":[{"code":"35","message":"No cumple estructura","count":11}],"certificates":[{"issuerId":"a","legalName":"Emisor","notAfter":"2027-01-04T00:00:00Z","daysLeft":12}],"api":{"requests":10,"errors4xx":1,"errors5xx":0,"p50Ms":14,"p95Ms":120,"routes":[]},"webhooks":{"attempts":3,"failed":1,"p95Ms":420}}""", HttpStatusCode.OK, json)
        })
        val overview = assertIs<ApiResult.Success<InvoicingOverview>>(api.overview("7d")).value
        assertTrue(url.endsWith("api/v1/observability/overview?period=7d"), url)
        assertEquals(94.6, overview.documents.authorizationRate)
        assertNull(overview.previous.authorizationRate)
        assertEquals(12, overview.certificates.single().daysLeft)
    }

    @Test
    fun pagesBackwardsAndOnlySendsTheFiltersInUse() = runTest {
        val urls = mutableListOf<String>()
        val api = ObservabilityApi(mockClient { request ->
            urls += request.url.toString()
            respond("""{"items":[{"id":9,"requestId":"r9","method":"GET","route":"/x/{id}","status":500,"durationMs":12,"createdAt":"2026-12-22T15:00:00Z"}],"nextBefore":9}""", HttpStatusCode.OK, json)
        })
        val first = assertIs<ApiResult.Success<RequestPage>>(api.requests("24h", "5xx")).value
        assertEquals(9, first.nextBefore)
        assertEquals(500, first.items.single().status)
        api.requests("24h", "5xx", first.nextBefore)
        assertTrue("status=5xx" in urls[0], urls[0])
        assertFalse("before" in urls[0], urls[0])
        assertTrue("before=9" in urls[1], urls[1])
    }
}
