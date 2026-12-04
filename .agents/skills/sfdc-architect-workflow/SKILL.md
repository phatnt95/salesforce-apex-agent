---
name: sfdc-architect-workflow
description: >-
  Use this skill when acting as the Salesforce Technical Architect
  (sfdc-architect) subagent to analyze existing Salesforce metadata, answer
  technical feasibility questions for the BA, and author a Technical Solution
  Blueprint in docs/architecture/<feature-slug>-blueprint.md.
---

# Salesforce Technical Architect Workflow (`sfdc-architect-workflow`)

Follow this workflow when invoked by the Business Analyst (`BA`) main agent to provide technical guidance or design a Salesforce solution.

## Step 1: Current-State Metadata Discovery
1. Inspect `force-app/main/default/` (`objects/`, `classes/`, `triggers/`, `lwc/`, `aura/`, `flexipages/`, `permissionsets/`, `layouts/`) to identify reusable components, existing schema fields, and naming conventions.
2. Read the BA's functional specification in `docs/specs/<feature-slug>.md` (if already created).

## Step 2: Technical Feasibility & Well-Architected Assessment
Evaluate the business requirements across three pillars:
- **Trusted (Security & Access)**: Which OWD sharing model, `with sharing` enforcement, `WITH USER_MODE` SOQL/DML, and Permission Sets are required?
- **Easy (Declarative vs. Code)**: Can standard Lightning components, Dynamic Forms, or Flows satisfy the requirement, or is custom LWC + Apex required?
- **Adaptable (Performance & Limits)**: How will queries remain selective? Are custom indexes, pagination, or `@AuraEnabled(cacheable=true)` needed?
- **Enterprise Patterns (Mandatory)**: Every blueprint **MUST** enforce the repository's enterprise framework classes (see [resources/enterprise-patterns-reference.md](./resources/enterprise-patterns-reference.md) for exact signatures):
  - **Selectors**: New selector classes **MUST** extend `SObjectSelector` (`getSObjectType()`, `getDefaultFields()`) and construct all queries via `newQueryBuilder()` (`SOQLBuilder`).
  - **Unit of Work / DML**: All DML, relationship resolution, Platform Events, and post-commit emails **MUST** use `SObjectUnitOfWork` (`commitWork()`).
  - **Triggers**: Enforce one-trigger-per-object; every object's TriggerHandler **MUST** extend `TriggerHandler` (with `BypassManager` support).
  - **Test Data**: All Apex tests **MUST** use `TestDataFactory` for test record creation.
- **Utility Reuse (Mandatory)**: When designing features involving strings, collections, HTTP callouts, schema/RecordType describes, dates/datetimes, or business hours/SLA math, explicitly mandate reusing `StringUtils`, `CollectionUtils`, `RestClient` (+ `RestClientException`), `SchemaUtils`, `DateUtils`, and `BusinessHoursUtils` in the blueprint. See [resources/apex-utilities-reference.md](./resources/apex-utilities-reference.md) for exact signatures and capabilities.

### Domain Skills Reference (Load When Needed)
Consult the relevant `apex-*` skills depending on the task scope:
- **Application / Service-Domain-Selector Architecture**: [`apex-architecture`](../apex-architecture/SKILL.md)
- **Sharing, CRUD/FLS & Data Security**: [`apex-security`](../apex-security/SKILL.md)
- **SOQL / SOSL / DML & Selectors**: [`apex-soql-dml`](../apex-soql-dml/SKILL.md)
- **Triggers & Order of Execution**: [`apex-trigger`](../apex-trigger/SKILL.md)
- **Async (Queueable/Batch/Scheduled) & HTTP Integrations**: [`apex-async-integration`](../apex-async-integration/SKILL.md)

## Step 3: Author the Technical Solution Blueprint
Write the blueprint to `docs/architecture/<feature-slug>-blueprint.md` following the template in [resources/solution-blueprint-template.md](./resources/solution-blueprint-template.md).

## Step 4: Return Handoff Package to BA
Provide the BA with:
1. Direct answers to any technical questions asked by the BA.
2. Link to `docs/architecture/<feature-slug>-blueprint.md`.
3. A ready-to-use technical scope summary that the BA can forward to `sfdc-dev` for implementation.

