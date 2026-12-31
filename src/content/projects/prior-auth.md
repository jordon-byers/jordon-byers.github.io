---
stack: [React 19, TypeScript, ASP.NET Core 9, Entity Framework Core, Azure SQL, Azure Service Bus, Azure Functions, Microsoft Entra ID, xUnit]
media:
  - video: /videos/prior-auth-approved.mp4
    title: Demo of one request approved automatically and another approved by a clinical reviewer
    poster: ../../assets/images/priorAuth-approved-poster.jpg
    caption: "Demo: prescribers and a reviewer sign in with Microsoft Entra ID. One request is approved automatically, another goes to the reviewer (no sound)"
  - video: /videos/prior-auth-denied.mp4
    title: Demo of a request that meets the criteria but is denied by a clinical reviewer
    poster: ../../assets/images/priorAuth-denied-poster.jpg
    caption: "Demo: a request meets the criteria, but the reviewer denies it and explains why (no sound)"
  - image: ../../assets/images/priorAuth6.png
    alt: Prescriber dashboard with a denied Ozempic request expanded to list each unmet requirement
    caption: The dashboard lists the reasons for a denial
  - image: ../../assets/images/priorAuth8.png
    alt: Reviewer screen with the submitted clinical criteria above approve and deny buttons and a notes field
    caption: The reviewer sees the clinical answers before deciding
---

## The problem

Prior authorization means getting a health plan's approval before it will cover a treatment. Plans use it to control costs and check that care is appropriate. For the people on the other side, it often means paperwork, phone calls and waiting. Doctors and their staff lose time they could spend on patients, and patients can wait for care their doctor has already decided they need.

Part of the trouble is that the rules are hard to see. They depend on both the treatment and the diagnosis: Humira for rheumatoid arthritis calls for different evidence than Humira for Crohn's disease. A prescriber may not know what's required until a request is denied, and the denial may not clearly say what was missing.

Software can't settle whether a treatment should need approval. It can show the requirements up front, decide clear cases quickly and explain every denial. This demo models that workflow. All patients and practitioners are fictional.

## Why it matters now

A federal rule, [CMS-0057-F](https://www.cms.gov/newsroom/fact-sheets/cms-interoperability-and-prior-authorization-final-rule-cms-0057-f), is pushing health plans in the same direction. It covers Medicare Advantage, Medicaid, CHIP and plans on the federal exchange:

- **Since January 2026:** plans must give a specific reason for each denial. Decisions are due within 72 hours for urgent requests and 7 calendar days for standard ones, although federal exchange plans are exempt from those deadlines.
- **Starting in 2027:** plans must offer a Prior Authorization API built on FHIR, the healthcare data standard. CMS recommends the Da Vinci guides for building it.

That rule doesn't cover drugs, which are what this demo uses as examples. In April 2026, CMS [proposed extending electronic prior authorization to drugs](https://www.cms.gov/newsroom/fact-sheets/2026-cms-interoperability-standards-prior-authorization-drugs-proposed-rule).

## How it works

1. Users sign in with Microsoft Entra ID, and their role decides what they can do: prescribers submit requests and reviewers decide them.
2. The prescriber picks a patient, a treatment and a diagnosis, and the form shows the questions for that combination.
3. The answers are checked in the browser and again by the API.
4. A background service compares the answers with the rule for that treatment and diagnosis.
5. The request is approved, denied with reasons, or sent to a clinical reviewer.
6. Each step is recorded in an audit table.

## From criteria to test cases

Wegovy shows how a written policy becomes something you can test. The BMI requirement changes if the patient has a weight-related condition, and a prior weight loss program is always required:

| Scenario | Expected result |
| --- | --- |
| No related condition, BMI of 30 | Meets criteria |
| No related condition, BMI below 30 | Denied |
| Related condition, BMI between 27 and 30 | Meets criteria |
| Related condition, BMI below 27 | Denied |
| No prior weight loss program | Denied |

Each scenario has an automated test. Requests that meet the Wegovy criteria still go to a reviewer, who can deny them for a reason the form doesn't cover, as in the second demo.

## Decisions and tradeoffs

- **Rules are data, not code.** Each rule stores its own form and criteria, so adding a treatment doesn't mean changing the database structure. The cost is that field names have to match across the form, the answers and the rule, and nothing in the database enforces that.
- **Structured questions instead of reading clinical notes with AI.** Structured answers can be checked reliably, and the approach follows where industry standards are heading. AI could fill in the form later without replacing it.
- **Reviewers only see requests that pass.** If a request already fails the criteria, it's denied with reasons and doesn't take up a reviewer's time.
- **A simpler data model than the industry standard.** The design borrows from FHIR and the Da Vinci prior authorization guide, but it doesn't claim to comply with them.

## A lesson in checking the documentation

My design notes said the database prevented duplicate rules for the same treatment and diagnosis. When I checked, that constraint had never been created, and the columns were defined in a way that made it impossible to add. I fixed both and corrected the notes. A documented rule isn't a real one until you've verified it.

## Known limitations

- Saving a request and queuing it for evaluation are separate steps. If the second one fails, the request is saved but never evaluated.
- Rules are loaded from seed data, and there's no screen for editing them.
- A denied request can't be corrected and resubmitted. The prescriber has to start a new one.
