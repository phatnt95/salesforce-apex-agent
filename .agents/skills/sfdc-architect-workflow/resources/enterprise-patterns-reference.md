# Enterprise Patterns Reference (`salesforce-apex-framework`)

Mandatory reference of existing enterprise framework base classes in `force-app/main/default/classes/`. Always design and implement features using these framework classes rather than writing raw SOQL, raw DML, ad-hoc trigger dispatching, or inline test data.

---

## 1. `SObjectSelector` (Selector Layer Base Class)
- **Modifier**: `public inherited sharing abstract class SObjectSelector`
- **Rule**: Every new SObject selector class **MUST** extend `SObjectSelector` and construct all queries via `newQueryBuilder()` (`SOQLBuilder`).
- **Required Abstract Overrides**:
  - `public abstract Schema.SObjectType getSObjectType()` (e.g., `return Account.SObjectType;`)
  - `public abstract List<String> getDefaultFields()` (must include `'Id'` at minimum)
- **Built-in Methods**:
  - `withUserMode()` → `SObjectSelector` (propagates `AccessLevel.USER_MODE` to `newQueryBuilder()`)
  - `selectAll()` / `selectAll(Integer limitCount)` → `List<SObject>` (default `DEFAULT_QUERY_LIMIT = 2000`)
  - `selectById(Set<Id> ids)` → `List<SObject>`
  - `selectMapById(Set<Id> ids)` → `Map<Id, SObject>`
  - `newQueryBuilder()` → `SOQLBuilder` (pre-loaded with `getSObjectType()`, `getDefaultFields()`, and `withUserMode()` if enabled)
- **Exception**: `SObjectSelector.SelectorException`

---

## 2. `SOQLBuilder` (Dynamic SOQL Builder)
- **Modifier**: `public inherited sharing class SOQLBuilder`
- **Rule**: All queries inside Selectors (and any dynamic SOQL) **MUST** be built and executed using `SOQLBuilder` instead of raw inline SOQL strings.
- **Constructors**:
  - `SOQLBuilder(String sObjectName)`
  - `SOQLBuilder(Schema.SObjectType sObjectType)`
- **Fluent Builder Methods**:
  - `selectField(String field)`
  - `selectFields(String fields)` / `selectFields(List<String> fields)` / `selectFields(Set<String> fields)` / `selectFields(Schema.FieldSet fieldSet)`
  - `selectSubQuery(SOQLBuilder subQueryBuilder)`
  - `whereCondition(String condition)`
  - `orderBy(String orderByClause)`
  - `setLimit(Integer limitCount)` / `setOffset(Integer offsetCount)`
  - `withSecurityEnforced()` / `withUserMode()` / `forUpdate()`
  - `bind(String key, Object value)` / `bind(Map<String, Object> binds)`
- **Static Sanitization & Formatting Helpers**:
  - `SOQLBuilder.sanitize(String input)`
  - `SOQLBuilder.escapeLike(String input)`
  - `SOQLBuilder.formatIds(Set<Id> ids)` / `SOQLBuilder.formatIds(List<Id> ids)`
- **Execution**:
  - `build()` → `String`
  - `execute()` → `List<SObject>`
  - `executeCount()` → `Integer`
- **Exception**: `SOQLBuilder.SOQLBuilderException`

---

## 3. `SObjectUnitOfWork` (Unit of Work / DML Layer)
- **Modifier**: `public inherited sharing class SObjectUnitOfWork`
- **Rule**: All DML operations (insert, update, upsert, delete), parent-child relationship resolution, Platform Event publishing, and post-commit email sending **MUST** be coordinated through `SObjectUnitOfWork` instead of raw DML (`insert`, `update`, `delete`) or direct `Database.*` calls.
- **Constructors**:
  - `SObjectUnitOfWork(List<Schema.SObjectType> sObjectTypes)` (dependency order, parent-before-child; defaults to `System.AccessLevel.SYSTEM_MODE`)
  - `SObjectUnitOfWork(List<Schema.SObjectType> sObjectTypes, System.AccessLevel accessLevel)`
- **Security**:
  - `withUserMode()` → `SObjectUnitOfWork` (sets `System.AccessLevel.USER_MODE`)
- **Registration Methods**:
  - `registerNew(SObject record)` / `registerNew(SObject record, Schema.SObjectField relatedToField, SObject relatedTo)`
  - `registerDirty(SObject record)` / `registerDirty(List<SObject> records)`
  - `registerUpsert(SObject record, Schema.SObjectField externalIdField)` / `registerUpsert(List<SObject> records, Schema.SObjectField externalIdField)`
  - `registerDelete(SObject record)` / `registerDelete(List<SObject> records)`
  - `registerRelationship(SObject record, Schema.SObjectField relatedToField, SObject relatedTo)`
  - `registerPublish(SObject platformEvent)` / `registerPublish(List<SObject> platformEvents)`
  - `registerEmail(Messaging.SingleEmailMessage email)` / `registerEmail(List<Messaging.SingleEmailMessage> emails)`
- **Execution & Lifecycle**:
  - `commitWork()` (wraps work in a `Savepoint` with automatic rollback on failure; resolves relationships; runs inserts, upserts, and updates in `sObjectTypes` order, deletes in reverse order, then publishes events and sends emails)
  - `clear()`
- **Exception**: `SObjectUnitOfWork.UnitOfWorkException`

---

## 4. `TriggerHandler` & `BypassManager` (Trigger Framework)
- **Modifiers**:
  - `public inherited sharing virtual class TriggerHandler`
  - `public inherited sharing class BypassManager`
- **Rule**: Enforce a **one-trigger-per-object** architecture. Triggers must contain no business logic and only invoke `new <Object>TriggerHandler().run();`. Every object's TriggerHandler **MUST** extend `TriggerHandler`.
- **Virtual Context Methods to Override**:
  - `protected virtual void beforeInsert()`
  - `protected virtual void beforeUpdate()`
  - `protected virtual void beforeDelete()`
  - `protected virtual void afterInsert()`
  - `protected virtual void afterUpdate()`
  - `protected virtual void afterDelete()`
  - `protected virtual void afterUndelete()`
- **Protected Context Collections**:
  - `newList` (`List<SObject>`), `oldList` (`List<SObject>`), `newMap` (`Map<Id, SObject>`), `oldMap` (`Map<Id, SObject>`)
- **Recursion & Bypass Controls**:
  - `setMaxLoopCount(Integer max)` (default `5`), `TriggerHandler.clearAllLoopCounts()`
  - `TriggerHandler.bypass(String handlerName)`, `clearBypass(String)`, `isBypassed(String)`, `clearAllBypasses()`
  - `BypassManager.bypass(String handlerName)`, `bypassAll()`, `clearBypass(String)`, `clearBypassAll()`, `clearAllBypasses()`, `isBypassed(String)` (supports declarative `Trigger_Bypass__mdt` + Custom Permissions)
- **Exception**: `TriggerHandler.TriggerHandlerException`

---

## 5. `TestDataFactory` (Centralized Test Data Creation)
- **Modifier**: `@isTest public class TestDataFactory`
- **Rule**: All `@IsTest` classes **MUST** use `TestDataFactory` to create test records rather than constructing SObjects inline. When testing a new SObject or scenario not yet covered, add reusable `create<Objects>(Integer count, ..., Boolean doInsert)` and `create<Object>(..., Boolean doInsert)` methods to `TestDataFactory`.
- **Existing Methods** (all use `Database.DMLOptions` with `duplicateRuleHeader.allowSave = true` when `doInsert = true`):
  - `createAccounts(Integer count, Boolean doInsert)` / `createAccount(Boolean doInsert)`
  - `createContacts(Integer count, Id accountId, Boolean doInsert)` / `createContact(Id accountId, Boolean doInsert)`
  - `createCases(Integer count, Id accountId, Boolean doInsert)` / `createCase(Id accountId, Boolean doInsert)`
  - `createLeads(Integer count, Boolean doInsert)` / `createLead(Boolean doInsert)`
