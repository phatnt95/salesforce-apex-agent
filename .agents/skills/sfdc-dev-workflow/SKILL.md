---
name: sfdc-dev-workflow
description: >-
  Use this skill when acting as the Salesforce Developer (sfdc-dev) subagent
  to scaffold, implement, format, lint, test Salesforce DX components
  (Apex, LWC, Objects, Triggers, Permission Sets) in force-app/main/default,
  and author best-practice Detailed Design Documentation after implementation.
---

# Salesforce Developer Workflow (`sfdc-dev-workflow`)

Follow this workflow when invoked by the Business Analyst (`BA`) main agent to implement specifications and architectural blueprints.

## Step 1: Review Project Conventions & Inputs
- **Functional Specification**: `docs/specs/<feature-slug>.md` (authored by `BA`)
- **Technical Solution Blueprint**: `docs/architecture/<feature-slug>-blueprint.md` (authored by `sfdc-architect`)
- **Package Directory**: `force-app/main/default/`
- **API Version**: `68.0` (configured in [`sfdx-project.json`](../../../sfdx-project.json))
- **Code Formatting**: Prettier with `prettier-plugin-apex` and `@prettier/plugin-xml`
- **Detailed Design Docs Directory**: `docs/design/<feature-slug>-detailed-design.md`

### Domain Skills Reference (Load When Needed)
Consult the relevant `apex-*` skills while implementing, testing, or reviewing code:
- **General Apex Conventions & Refactoring**: [`apex-core`](../apex-core/SKILL.md)
- **Service / Domain / Selector Architecture**: [`apex-architecture`](../apex-architecture/SKILL.md)
- **Sharing, CRUD/FLS & Secure Queries**: [`apex-security`](../apex-security/SKILL.md)
- **SOQL / SOSL / DML & Bulk Data Access**: [`apex-soql-dml`](../apex-soql-dml/SKILL.md)
- **Triggers & Handlers**: [`apex-trigger`](../apex-trigger/SKILL.md)
- **Async (Queueable/Batch/Scheduled) & Callouts**: [`apex-async-integration`](../apex-async-integration/SKILL.md)
- **Apex Unit Tests & Mocking**: [`apex-testing`](../apex-testing/SKILL.md)
- **Pre-Handoff Code Review**: [`apex-code-review`](../apex-code-review/SKILL.md)

## Step 2: Scaffolding & Implementation
You can scaffold components using `sf template generate` or create the files directly:
- **Apex Class**:
  `sf template generate class --name <ClassName> --output-dir force-app/main/default/classes`
- **Apex Trigger**:
  `sf template generate trigger --name <TriggerName> --output-dir force-app/main/default/triggers`
- **Lightning Web Component (LWC)**:
  `sf template generate lightning component --type lwc --name <componentName> --output-dir force-app/main/default/lwc`

### Coding Guardrails
- **Apex**:
  - Default to `public with sharing class <Name>` (or `public inherited sharing class <Name>` for framework/selector/service layers).
  - Enforce user-mode security on all queries and DML via `SObjectSelector.withUserMode()` and `SObjectUnitOfWork.withUserMode()` (or `AccessLevel.USER_MODE`) unless documented system-mode access is required in the blueprint.
  - Never place SOQL or DML statements inside `for`/`while` loops.
  - Annotate LWC-callable methods with `@AuraEnabled(cacheable=true)` for reads and `@AuraEnabled` for mutations, wrapping unexpected exceptions in `AuraHandledException`.
  - **Mandatory Enterprise Patterns**: Always follow the repository's enterprise framework classes (documented in [enterprise-patterns-reference.md](../../references/enterprise-patterns-reference.md)):
    - **Selectors** → Extend `SObjectSelector` (`getSObjectType()`, `getDefaultFields()`) and build all queries via `newQueryBuilder()` (`SOQLBuilder`).
    - **DML & Transactions** → Use `SObjectUnitOfWork` (`registerNew`, `registerDirty`, `registerUpsert`, `registerDelete`, `registerRelationship`, `commitWork()`) instead of raw DML (`insert`/`update`/`delete`) or direct `Database.*` calls.
    - **Triggers & Handlers** → One logicless trigger per object calling `new <Object>TriggerHandler().run();`; every object's TriggerHandler **MUST** extend `TriggerHandler` (integrated with `BypassManager`).
    - **Unit Test Data** → Use `TestDataFactory` in all `@IsTest` classes (add new reusable `create*` factory methods for new SObjects).
  - **Mandatory Utility Reuse**: Always use the repository's existing utility classes (documented in [apex-utilities-reference.md](../../references/apex-utilities-reference.md)) instead of writing ad-hoc boilerplate:
    - String operations → `StringUtils`
    - SObject/List operations → `CollectionUtils`
    - HTTP callouts → `RestClient` & `RestClientException`
    - Schema & RecordType lookups → `SchemaUtils`
    - Date/Datetime formatting, parsing & boundaries → `DateUtils`
    - Business Hours & SLA calculations → `BusinessHoursUtils`
- **LWC**:
  - Use `lwc:if`, `lwc:elseif`, `lwc:else` directives (never legacy `if:true` / `if:false`).
  - Place unit tests in `force-app/main/default/lwc/<componentName>/__tests__/<componentName>.test.js`.

## Step 3: Local Verification & Quality Gates
Run these commands before reporting completion to the `BA` main agent:

1. **Format Code & Metadata XML**:
   ```bash
   npm run prettier
   ```
2. **Verify Formatting**:
   ```bash
   npm run prettier:verify
   ```
3. **Lint LWC / Aura JavaScript**:
   ```bash
   npm run lint
   ```
4. **Run LWC Jest Unit Tests**:
   ```bash
   npm run test:unit
   ```

## Step 4: Author Mandatory Detailed Design Documentation (Post-Implementation)
After completing code implementation and unit tests, you **MUST** write a comprehensive **Detailed Design Document** in `docs/design/<feature-slug>-detailed-design.md` following the best-practice template in [resources/detailed-design-template.md](./resources/detailed-design-template.md).

### Best Practices Required in Every Detailed Design Document:
1. **Document Overview & Traceability**: Link back to the BA Functional Spec (`docs/specs/<feature-slug>.md`) and Architect Blueprint (`docs/architecture/<feature-slug>-blueprint.md`), list API version (`68.0`), and provide an executive summary.
2. **Architecture & Sequence Diagram**: Include a Mermaid `sequenceDiagram` or `flowchart` showing the exact interaction between the User, LWC, Lightning UI API / LDS, Apex Controller, and Database.
3. **Data Model & Schema Design**: Document all standard/custom objects, fields, data types, picklist values, OWD/sharing expectations, and FLS rules.
4. **Backend Design & Governor Limits Analysis**: Document Apex classes, method signatures, exact SOQL queries, selectivity/indexing considerations, bulkification, governor limit consumption table, and exception handling (`AuraHandledException`).
5. **Frontend (LWC) Design**: Document component hierarchy, `@wire` adapters, reactive properties, data transformation logic, SLDS styling, and accessibility (`role="alert"`, `alternative-text`, loading/empty/error states).
6. **Security & Access Control**: Detail record-level security (`with sharing`), object/field-level enforcement (`WITH USER_MODE`), and Permission Set metadata.
7. **Testing & QA Strategy**: Map every Apex unit test method and LWC Jest test case to the BA Acceptance Criteria (`AC-1`, `AC-2`, etc.), covering positive, negative, empty, error, and bulk scenarios.
8. **Deployment & Post-Deployment Runbook**: Provide the complete list of deployable metadata files, `sf project deploy start` CLI commands, and post-deployment configuration steps.

## Step 5: Return Handoff Package to BA
Return a concise report containing:
1. Created/updated metadata and code file paths.
2. Path to the generated **Detailed Design Document** (`docs/design/<feature-slug>-detailed-design.md`).
3. How each Acceptance Criterion (`AC-1..AC-n`) is satisfied.
4. Exact pass/fail status of `prettier:verify`, `lint`, and `test:unit`.
