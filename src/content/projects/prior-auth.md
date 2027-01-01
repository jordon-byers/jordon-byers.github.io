---
stack: [React 19, TypeScript, ASP.NET Core 9, Entity Framework Core, Azure SQL, Azure Service Bus, Azure Functions, Microsoft Entra ID, GitHub Actions, xUnit]
media:
  - video: /videos/prior-auth-approved.mp4
    title: Demo of one request approved automatically and another approved by a clinical reviewer
    poster: ../../assets/images/priorAuth-approved-poster.jpg
    caption: "Demo: prescribers and a reviewer sign in with Microsoft Entra ID. One request is approved automatically, another goes to the reviewer (no sound). Recorded before I corrected several drug codes in the demo data. The Azure environment has since been shut down to save costs."
  - video: /videos/prior-auth-denied.mp4
    title: Demo of a request that meets the criteria but is denied by a clinical reviewer
    poster: ../../assets/images/priorAuth-denied-poster.jpg
    caption: "Demo: a request meets the criteria, but the reviewer denies it and explains why (no sound)"
---

## The problem

My doctor prescribed me a medication that has been generic for more than ten years and costs about $30 a month. At the pharmacy, I was told it couldn't be filled until prior authorization was complete. So I became the middleman. I had to get a message back to my doctor asking her to complete it, and only then could I pick up my medication.

Mine was a simple case. In the [American Medical Association's latest survey](https://www.ama-assn.org/press-center/ama-press-releases/ama-survey-prior-authorization-reform-pledge-falls-short-physicians), each doctor and their staff spend an average of 13 hours a week on these requests, and 79% of doctors say patients abandon treatment because of them. Many denials don't hold up, either. In Medicare Advantage, [only 11.5% of denials were appealed in 2024, but 80.7% of those appeals succeeded at least in part](https://www.kff.org/medicare/medicare-advantage-insurers-made-nearly-53-million-prior-authorization-determinations-in-2024/).

Part of the problem is that information arrives too late. The rules depend on both the treatment and the diagnosis, and they're hard to see. A prescriber may not learn what's required until a request is denied, and the denial may not say what was missing. That's the part this demo takes on.

It shows the requirements up front, decides clear cases quickly and explains every denial. Regulation is heading the same way: [CMS-0057-F](https://www.cms.gov/newsroom/fact-sheets/cms-interoperability-and-prior-authorization-final-rule-cms-0057-f) requires many plans to give specific denial reasons and, from 2027, a prior authorization API. It doesn't cover drugs, but CMS has [proposed adding them](https://www.cms.gov/newsroom/fact-sheets/2026-cms-interoperability-standards-prior-authorization-drugs-proposed-rule). All patients and practitioners here are fictional.

![Prescriber dashboard with a denied Ozempic request expanded to list each unmet requirement](../../assets/images/priorAuth6.png)

## My role

I built this on evenings and weekends with help from several AI assistants. Claude wrote much of the front end and the first drafts of most design records. I set the direction, reviewed and corrected the work, deployed it to Azure and worked through the problems described below.

## How it works

![Architecture diagram. Prescribers and clinical reviewers both use a React portal, which calls an ASP.NET Core API. The API saves requests to Azure SQL and puts request IDs on a Service Bus queue. An Azure Function takes each ID from the queue, runs the rules and saves the result to Azure SQL.](../../assets/images/prior-auth-architecture.svg)

1. The prescriber signs in and picks a patient, a treatment and a diagnosis. The form shows the questions for that combination.
2. The API checks the answers again and saves the request.
3. It puts the request's ID on a queue, so the prescriber doesn't wait for the decision.
4. An Azure Function picks up the ID and compares the answers with the rule.
5. It saves the result. Requests that fail are denied with reasons. Requests that pass are approved or, for some treatments, sent to a reviewer.
6. The reviewer sees the clinical answers and makes the final decision.

![Reviewer screen with the submitted clinical answers above approve and deny buttons and a notes field](../../assets/images/priorAuth8.png)

## Rules are data, not code

Each rule stores its own form and its own criteria, so adding a treatment doesn't mean changing the database structure. This is the Wegovy rule. The BMI requirement is lower for patients with a weight-related condition:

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

Each of these scenarios has an automated test:

| Scenario | Expected result |
| --- | --- |
| No related condition, BMI of 30 | Meets criteria |
| No related condition, BMI below 30 | Denied |
| Related condition, BMI between 27 and 30 | Meets criteria |
| Related condition, BMI below 27 | Denied |
| No prior weight loss program | Denied |

The cost of this design is that field names have to match across the form, the answers and the rule, and nothing in the database enforces that.

I also found a gap in my own notes. They said the database allowed only one rule per treatment and diagnosis, but that constraint had never been created. I added it and corrected the notes.

## Key decisions

### A simpler model than the industry standard

Da Vinci, the main US guide for electronic prior authorization, submits each request as a FHIR `Claim` that points to the clinical order. I used the order itself, `ServiceRequest`, as the request.

That saved me from modeling insurance coverage and a separate response. The cost is that the order and the request for approval share one record, so a denied request can't be corrected and resubmitted. The design borrows from FHIR but doesn't claim to comply with it.

### Structured questions instead of AI reading notes

An AI model could pull answers from a clinical note, but its mistakes would be hard to catch. Structured answers can be checked reliably, and the design lines up with Da Vinci's approach to collecting documentation:

| Da Vinci | This project |
| --- | --- |
| `Questionnaire` | The form stored with each rule |
| `QuestionnaireResponse` | The prescriber's answers |
| CQL, a language for clinical logic | The rule's criteria |

The big difference is the source of the answers. Da Vinci can fill them in from the patient's chart, while mine relies on what the prescriber enters.

### A queue, with a known gap

With a queue, requests can wait safely if the Function is down. But saving a request and queuing it are separate steps. If the second one fails, the request is saved and never evaluated.

The standard fix is a transactional outbox: save the message in the same transaction as the request, then let a background process deliver it. That work is on a branch and isn't merged yet.

### Identities instead of passwords, where possible

In an [earlier project](/projects/collaborative-value-exchange/), my app ran its own accounts, so it had to handle everyone's passwords. That can work for a single app. Here, Microsoft Entra ID handles sign-in. My app never sees a password, and the API checks each person's role from their token.

Moving to the cloud taught me that services need identities too. The API signs in to Azure SQL with a managed identity, and GitHub Actions deploys the backend with short-lived OIDC tokens, so neither relies on a stored password. The tradeoff was a slower first connection, which led to the second problem below.

The job isn't finished. A few secrets remain, including the Service Bus connection string and the front-end deployment token.

## Two problems that taught me the most

### The code that was never deployed

This was the first project where I built a CI/CD pipeline. GitHub Actions ran the tests against a real SQL Server, then updated the database and deployed the API.

I added a setting that sends some treatments to a reviewer. It worked on my machine, but in Azure the new values never reached the database. I spent about nine hours over three days looking for a bug in SQL Server and Entity Framework.

- **Cause:** An Azure Function loads the rules, and my pipeline deployed the API and database changes but not the Function. Azure was still running old code.
- **Fix:** I added the Function to the pipeline and removed the changes I'd made while chasing the wrong cause.
- **Lesson:** A successful run only proves the parts the pipeline covers.

Five days later, every Wegovy request was going to review, even ones that should have been denied. I wrote the tests in the table above before I found the reason: an old copy of the Function was still running on my machine. Both times, the code I was reading wasn't the code that was running.

### The first request always failed

After the app sat idle, the first request often returned an error, then everything worked a minute or two later. This took more than a week of evenings and weekends, because two delays looked like one bug.

- **Cause:** A newly started app can wait a while for its first identity token. I'd also chosen a low-cost database tier that pauses when idle, and it dropped connections while waking up.
- **Why the standard fix didn't work:** Entity Framework decides what to retry by SQL error number. This failure was a network reset underneath the SQL error, so it was never retried.
- **Fix:** I wrote a [retry strategy](https://github.com/jordon-byers/prior-auth-portal/blob/main/PriorAuth.Data/TransientLoginRetryStrategy.cs) that looks inside the error for a dropped connection. The API also wakes the database at startup.

Some AI assistants sent me confidently in the wrong direction. What settled it was reading the logs in order and asking which layer had failed.

## An audit trail

In healthcare, you need to be able to show how a decision was made. Each request has a history in an audit table: when it was created, queued and evaluated, the result of each rule, and every status change.

It proved useful right away. It showed that the events for a single request didn't share the same tracking ID. The API was putting the ID inside the message, while the Function looked for it on the envelope.

## Known limitations

- **Access is too broad.** Any signed-in prescriber can see every prescriber's requests. A fix is on a branch.
- **The audit trail has a gap.** It records that a reviewer made a decision, but not which reviewer.
- **Failed messages go unnoticed.** After repeated failures, a message moves to a dead-letter queue that nothing monitors.
- **Missing information counts as a denial.** The rule engine can tell them apart, but the app doesn't yet.
- **The Azure setup isn't in code.** Bicep templates for it are on a branch.
- **Rules can't be edited in the app.** They're loaded from seed data.
