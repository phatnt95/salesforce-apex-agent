# Apex Utilities Reference (`salesforce-apex-utilities`)

Mandatory reference of existing Apex utility classes in `force-app/main/default/classes/`. Always reuse these utilities instead of writing ad-hoc boilerplate or raw platform calls.

---

## 1. `RestClient` & `RestClientException` (HTTP Callouts)
- **Modifier**: `public with sharing`
- **Entry Points**:
  - `RestClient.namedCredential(String credentialName)` → `callout:<credentialName>`
  - `RestClient.endpoint(String endpointUrl)`
- **Builder Methods**:
  - `path(String relativePath)`
  - `get()`, `post()`, `put()`, `patch()`, `del()`, `method(String httpMethod)`
  - `header(String key, String value)`, `headers(Map<String, String> headers)`
  - `queryParam(String key, Object value)`, `queryParams(Map<String, Object> params)`
  - `body(String rawBody)`, `jsonBody(Object payload)` (sets `Content-Type: application/json`)
  - `timeout(Integer timeoutMs)` (`1`–`120000`)
  - `validateStatus(Boolean enabled)`, `expectStatus(Integer statusCode)`, `expectStatuses(Set<Integer> statusCodes)`
  - `retry(Integer maxRetries)` (capped at `3`), `retryOn(Set<Integer> statusCodes)`, `retryOnCalloutException(Boolean enabled)`
  - `copy()` (clones config for safe template reuse)
- **Execution**:
  - `send()` → `HttpResponse`
  - `sendForString()` → `String`
  - `sendForObject(Type responseType)` → `Object`
- **Exception**: `RestClientException` (`getStatusCode()`, `getStatus()`, `getResponseBody()`, `getHttpMethod()`, `getEndpoint()`, `getAttemptsMade()`)

---

## 2. `CollectionUtils` (SObject & List Helpers)
- **Modifier**: `public inherited sharing`
- **Methods**:
  - `pluckIds(List<SObject> records, Schema.SObjectField field)` → `Set<Id>`
  - `pluckStrings(List<SObject> records, Schema.SObjectField field)` → `Set<String>`
  - `groupById(List<SObject> records, Schema.SObjectField field)` → `Map<Id, List<SObject>>`
  - `indexById(List<SObject> records, Schema.SObjectField field)` → `Map<Id, SObject>` (latest wins)
  - `chunk(List<SObject> items, Integer chunkSize)` → `List<List<SObject>>`
  - `chunk(List<Object> items, Integer chunkSize)` → `List<List<Object>>`

---

## 3. `SchemaUtils` (Transaction-Cached Describe & RecordType)
- **Modifier**: `public inherited sharing` (never calls `Schema.getGlobalDescribe()`)
- **Methods**:
  - `getDescribe(Schema.SObjectType sObjectType)` → `Schema.DescribeSObjectResult`
  - `getRecordTypeId(Schema.SObjectType sObjectType, String developerName)` → `Id` (throws `SchemaUtils.SchemaException` if missing)
  - `hasRecordType(Schema.SObjectType sObjectType, String developerName)` → `Boolean`
  - `getRecordTypeDeveloperName(Schema.SObjectType sObjectType, Id recordTypeId)` → `String` (throws `SchemaUtils.SchemaException` if missing)
- **Test Helper**: `@TestVisible clearCache()`

---

## 4. `StringUtils` (String, Masking & Sanitization)
- **Modifier**: `public inherited sharing`
- **Methods**:
  - `defaultIfBlank(String input, String defaultValue)` → `String`
  - `defaultIfNull(String input, String defaultValue)` → `String`
  - `truncate(String input, Integer maxLength)` / `truncate(String input, Integer maxLength, String suffix)` → `String`
  - `mask(String input, Integer visibleStart, Integer visibleEnd)` / `mask(String input, Integer visibleStart, Integer visibleEnd, String maskChar)` → `String`
  - `maskEmail(String email)` → `String`
  - `splitAndTrim(String input, String delimiter)` → `List<String>`
  - `joinNonBlank(List<String> values, String delimiter)` / `joinNonBlank(Set<String> values, String delimiter)` → `String`
  - `equalsAnyIgnoreCase(String target, List<String> candidates)` / `equalsAnyIgnoreCase(String target, Set<String> candidates)` → `Boolean`
  - `containsIgnoreCase(String input, String searchStr)` → `Boolean`
  - `stripHtml(String html)` → `String`
  - `randomAlphanumeric(Integer length)` → `String`

---

## 5. `DateUtils` (ISO-8601, Boundaries & Range Helpers)
- **Modifier**: `public inherited sharing`
- **Methods**:
  - `formatIsoDate(Date value)` → `String` (`yyyy-MM-dd`)
  - `formatIsoDatetime(Datetime value)` → `String` (`yyyy-MM-dd'T'HH:mm:ss'Z'`)
  - `parseIsoDate(String isoDate)` → `Date`
  - `parseIsoDatetime(String isoDatetime)` → `Datetime`
  - `startOfDayGmt(Date | Datetime)` / `endOfDayGmt(Date | Datetime)` → `Datetime`
  - `startOfDay(Date | Datetime)` / `endOfDay(Date | Datetime)` → `Datetime` (user local timezone)
  - `startOfMonth(Date)` / `endOfMonth(Date)` → `Date`
  - `startOfQuarter(Date)` / `endOfQuarter(Date)` → `Date`
  - `isBetween(Date target, Date startDate, Date endDate)` → `Boolean`
  - `isOverlapping(Date start1, Date end1, Date start2, Date end2)` → `Boolean`
  - `daysBetween(Date startDate, Date endDate)` → `Integer`

---

## 6. `BusinessHoursUtils` (Transaction-Cached `BusinessHours` & SLA Math)
- **Modifier**: `public inherited sharing` (SOQL uses `WITH SYSTEM_MODE` + transaction cache)
- **Lookup Methods**:
  - `getDefaultBusinessHoursId()` → `Id`
  - `getBusinessHoursId(String businessHoursName)` → `Id`
- **SLA Methods** (each has default-BH and `String businessHoursName` overloads):
  - `isWithin([String name,] Datetime target)` → `Boolean`
  - `addMinutes([String name,] Datetime startTime, Long minutes)` → `Datetime`
  - `addHours([String name,] Datetime startTime, Decimal hours)` → `Datetime`
  - `addDays([String name,] Datetime startTime, Integer businessDays)` / `addDays([String name,] Datetime startTime, Integer businessDays, Decimal hoursPerBusinessDay)` → `Datetime`
  - `diffMinutes([String name,] Datetime startTime, Datetime endTime)` → `Long`
  - `diffHours([String name,] Datetime startTime, Datetime endTime)` → `Decimal`
  - `nextStartDate([String name,] Datetime target)` → `Datetime`
- **Exception & Test Helpers**: `BusinessHoursUtils.BusinessHoursException`; `@TestVisible clearCache()`, `setMockDefaultBusinessHoursId(Id)`, `setMockBusinessHoursId(String, Id)`
