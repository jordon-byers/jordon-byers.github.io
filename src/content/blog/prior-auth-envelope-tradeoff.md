---
title: "I Used the Wrong FHIR Resource for My Prior Auth Portal. Here's What It Cost."
description: "Mapping my prior authorization portal against the Da Vinci CRD, DTR and PAS guides, comparing my JSON rule engine to CQL, and writing the ADR to move from ServiceRequest to Claim."
date: 2026-12-12
tags: [fhir, da-vinci, prior-authorization, cql, dotnet, azure, adr]
---

Today was a study day. I've been working through HL7's Da Vinci implementation guides for prior authorization: **CRD**, **DTR** and **PAS**. I've also been learning **CQL**, the language payers use to express clinical criteria. I have a project that implements prior auth, my [prior-auth-portal](https://github.com/jordon-byers/prior-auth-portal), so the obvious next step was to put the two side by side and see where my design matches the real thing and where it doesn't.

The short version: the portal gets the *shape* of the workflow right. But it made a modeling shortcut early on that I now understand much better, and it's the kind of shortcut that's worth writing about.

## The workflow as I built it

The portal is a .NET 9 and Azure app. A prescriber picks a patient, a service or drug, and an indication. The API looks up the matching `AuthRule`, which carries two JSON documents: a **FormDefinition** that drives the dynamic form, and a **RuleDefinition** that the evaluation engine runs. The submitted request and an outbox message are saved in one SQL transaction. A dispatcher publishes the request ID to Service Bus, and an Azure Function runs the rule engine and records the outcome. Requests that pass, and whose rule requires it, go to a human reviewer.

[![Swimlane diagram of the prior-auth-portal workflow: prescriber, API, Azure SQL, outbox and Service Bus, Azure Function and reviewer lanes, from rule lookup through evaluation to the dashboard](/images/prior-auth-as-built.svg)](/images/prior-auth-as-built.svg)

Every step happens inside one system. That system plays the provider (the prescriber's UI) and the payer (the rules, the reviewer) at the same time.

## The workflow as Da Vinci specifies it

In the real world, those roles belong to different organizations. Each Da Vinci guide covers one hop between them:

- **CRD (Coverage Requirements Discovery)** answers "does this need prior auth?" while the clinician is placing the order. The EHR calls a payer service through CDS Hooks when an order is signed, and gets back a card saying whether PA is needed, plus a link to launch DTR.
- **DTR (Documentation Templates and Rules)** collects the documentation. The payer sends a package containing a FHIR `Questionnaire` and the CQL libraries behind it. The CQL runs **against the patient's chart in the EHR** and fills in as many answers as it can. The clinician answers the rest, and the result is saved as a `QuestionnaireResponse`.
- **PAS (Prior Authorization Support)** submits the request. The EHR builds a Bundle with a `Claim` (`use = preauthorization`), Coverage, the order and the QuestionnaireResponse, and posts it to `Claim/$submit`. The payer returns a `ClaimResponse` with a decision code and an authorization number. If the decision is pended, the provider checks back with `$inquire` or gets notified through a subscription.

[![Swimlane diagram of the Da Vinci workflow across clinician, provider EHR, DTR app, payer CRD, payer DTR, payer PAS and payer UM lanes](/images/prior-auth-da-vinci.svg)](/images/prior-auth-da-vinci.svg)

## The biggest difference: where the evidence comes from

When I first mapped my design against DTR, it felt close. My FormDefinition is basically a Questionnaire. My `ClinicalData` JSON is basically a QuestionnaireResponse. My RuleDefinition is a homegrown, JSON-shaped stand-in for CQL. Here is my Wegovy rule:

```json
{
  "rules": [
    {
      "type": "conditional",
      "condition": { "field": "comorbidity", "operator": "equals", "value": true },
      "then": [{ "field": "bmi", "operator": "gte", "value": 27 }],
      "else": [{ "field": "bmi", "operator": "gte", "value": 30 }]
    },
    { "field": "priorWeightLossProgram", "operator": "equals", "value": true }
  ]
}
```

And roughly the same logic in CQL:

```text
define "Latest BMI":
  Last([Observation: "BMI"] O
    where O.status in { 'final', 'amended', 'corrected' }
    sort by (effective as FHIR.dateTime)).value

define "Has Comorbidity":
  exists [Condition: "Weight Comorbidities"] C
    where C.clinicalStatus ~ "active"

define "BMI Criterion Met":
  if "Has Comorbidity" then "Latest BMI" >= 27 'kg/m2'
  else "Latest BMI" >= 30 'kg/m2'
```

The logic is the same. The data source isn't. My engine checks what the prescriber *typed*: "BMI is 31, comorbidity: yes." The CQL looks up the *evidence*: the most recent final BMI Observation in the chart, and any active Condition whose code is in a comorbidity ValueSet. That's why CQL comes with terminology, units and three-valued logic. A missing BMI is `null`, not `false`, and DTR turns that `null` into a question for the clinician. My engine handles the same case by returning `NeedsMoreInfo`.

## The shortcut: ServiceRequest as the envelope

Early on I wrote [ADR-001](https://github.com/jordon-byers/prior-auth-portal/tree/main/PriorAuthApi/Docs/ADR), which made `ServiceRequest` the prior auth "envelope" and gave it an optional child `MedicationRequest` for drug PAs. I considered `Claim` and rejected it as too much overhead for a portfolio project. That was expedient, and it was the right call at the time: it let me spend my effort on the rules engine, the dynamic form and the async pipeline, which are what actually drive a determination.

Looking at PAS today, I can see what that shortcut merged. There are two different things here:

- **The order** (`ServiceRequest` or `MedicationRequest`) is clinical. The provider owns it, and it exists whether or not anyone needs prior auth.
- **The authorization request** (`Claim`) is administrative. It's addressed to one payer under one Coverage, and it gets its own response, authorization number and resubmissions.

PAS doesn't replace the order with a Claim. It **wraps** it: each claim item points at the order. My `PriorAuthRequest` table is both things at once, and that shows up as real limitations:

1. **No resubmission.** A request marked `NeedsMoreInfo` can't be amended, because the order and the authorization attempt are the same row.
2. **No Coverage.** The insurer is implied. I can't say which plan a request is against or carry a member ID.
3. **The diagnosis lives on the rule, not the request.** It's a fact about this patient, but it's only reachable through the policy.
4. **The decision is a status column**, not a response with an authorization number.
5. **The parent/child relationship isn't FHIR.** `ServiceRequest` and `MedicationRequest` are peers. A drug order doesn't need a ServiceRequest at all.

## The fix: ADR-009

So I wrote a new ADR. ADR-009 proposes to:

- **Split the order from the request.** `ServiceRequest` becomes its own table, `MedicationRequest` becomes a peer, and `PriorAuthRequest` becomes the Claim: it points at exactly one order and gains Coverage, a diagnosis code, an authorization number, and a link to the attempt it resubmits.
- **Keep storage relational** and produce the FHIR shape at the edge, the same approach as before. The one change is using the Firely SDK at the new `Claim/$submit` endpoint, because hand-building Bundles with cross-references is where bugs come from.
- **Return a pended `ClaimResponse` right away.** This was my favorite discovery of the day. My evaluation is already asynchronous: outbox, then Service Bus, then a Function. PAS has a pended-then-final flow built in. The architecture I chose for reliability turns out to match how the standard expects payers to behave, so the new endpoint doesn't require a redesign.

The ADR maps every Claim field to its source in my schema, maps my statuses to PAS decision codes, and splits the migration into four phases that can each ship on their own. Phase 1, adding Coverage, is a good first evening.

## The thing I didn't know

While writing the ADR I learned that drugs dispensed under the **pharmacy benefit**, which likely includes my Wegovy and Xarelto scenarios, usually don't go through PAS at all. They go through a different standard, **NCPDP SCRIPT ePA**. CMS's prior authorization rule (CMS-0057-F) also leaves drugs out of its API requirements. So my procedure scenarios (MRI knee, BRCA testing) are the reference PAS examples, and the ADR now says so instead of overclaiming.

## Takeaways

- **A shortcut is fine if it's written down.** ADR-001 named the tradeoff, so today was "here's what it cost and here's the way out," not "oops."
- **Compare your design against the spec early.** Drawing my workflow next to the Da Vinci one took an afternoon and showed me more than weeks of reading the guides alone.
- **Ask where the data comes from.** The difference between my rules and CQL isn't syntax. It's whether the evidence comes from a form someone filled in or from the patient's record.

Next up: Phase 1 of ADR-009. After that, serving my FormDefinition as a real FHIR `Questionnaire`.
