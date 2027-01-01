---
stack: [Java 21, Spring Boot, FHIR R4, Google Cloud Healthcare API, BigQuery, Cloud Run, PostgreSQL, Terraform, GitHub Actions, Angular]
liveUrl: https://care-gap-dashboard-689499108791.us-central1.run.app/
media:
  - image: ../../assets/images/care-gap-flow.svg
    alt: "Data flow in three steps. The ingestion service saves patient files to a FHIR store, which copies them to BigQuery. Gap analysis runs SQL in BigQuery and saves results to PostgreSQL. The API and dashboard read from PostgreSQL."
    caption: How patient data becomes a list of care gaps
  - image: ../../assets/images/careGapNew.png
    alt: Care gap dashboard with open and closed counts for three measures above a filterable table of patients
    caption: The dashboard after the fix, using synthetic patients
---

## The problem

A care gap is recommended care that a patient hasn't received, such as an overdue cancer screening. For the patient, it can mean a serious illness found too late. For health plans and providers, it also affects what they get paid.

In Medicare Advantage, cancer screening rates count toward a plan's star rating, and plans with four or more stars qualify for higher payments. That bonus program was projected to cost Medicare [at least $13.4 billion in 2026](https://www.kff.org/medicare/medicare-will-spend-more-than-13-billion-on-the-medicare-advantage-quality-bonus-program-in-2026/). Plans often share that pressure with providers through [value-based contracts](https://www.ama-assn.org/system/files/2019-04/medicare-advantage-value-based-contracts.pdf), which can tie part of a provider's pay to quality targets.

So a list of care gaps has to be right. It tells a care team who to call, and it's also how plans and providers are judged. Building one means combining records from different places and applying a precise rule: who should have the service, what counts as having it, and how recently.

This project does that with synthetic patients. It contains no real health data.

## My role

I directed Claude Code to build this project, and it wrote most of the code. My work has been setting the direction, reviewing how it works, testing it on Google Cloud and extending it:

- **Moved the database off the public internet.** I designed a private network in Terraform and moved the database and the services that use it onto it.
- **Worked through deployment problems with Claude.** One missing Google Cloud setting stopped two services from starting. In another case, the dashboard had two valid web addresses, but the API only accepted one.
- **Traced the data from end to end.** I followed care gap results from the analysis back into the FHIR store and on to BigQuery.

## Turning a measure into a rule

Each measure defines who is included and what closes the gap. These are simplified versions of HEDIS, a widely used set of healthcare quality measures:

| Measure | Who is included | What closes the gap |
| --- | --- | --- |
| Breast cancer screening | Women aged 50 to 74 | A mammogram in the last 27 months |
| Diabetes: HbA1c testing | People with diabetes aged 18 to 75 | An HbA1c result in the last 12 months |
| Colorectal cancer screening | Adults aged 45 to 75 | A colonoscopy in the last 10 years, or a stool test in the last year |

## Tracing a wrong number

The dashboard showed that nobody had completed a breast or colorectal cancer screening. HbA1c testing looked normal, which pointed to those two measures rather than the whole pipeline.

- **Cause:** FHIR can record a procedure with a single date or with a start and end time. The queries only read the single date, but the synthetic data uses start and end times, so every mammogram and colonoscopy was missed.
- **Fix:** Both queries now use the start time when there is no single date. An automated test checks that they read both formats.
- **Result:** After a re-run, the number of patients in each measure stayed the same, and only the two affected measures changed.

| Measure | Patients | Closed before | Closed after |
| --- | --- | --- | --- |
| Breast cancer screening | 18 | 0 | 2 |
| Diabetes: HbA1c testing | 8 | 7 | 7 |
| Colorectal cancer screening | 45 | 0 | 23 |

I worked through this with Claude, which helped find the cause and wrote the code change.

## Key takeaways

### One database isn't always enough

Until this project, I'd only ever used SQL Server. This one has three data stores, each built for a different kind of work:

| Data store | What it's good at | Its job here |
| --- | --- | --- |
| FHIR store | Keeping each clinical record accurate and up to date | The source of truth for patient records |
| BigQuery, a data warehouse | Scanning and combining very large numbers of records | Finding care gaps across all patients |
| PostgreSQL | Answering small, specific requests quickly | Serving the dashboard |

The principle is to keep population-wide queries off the system that holds live clinical records, and to keep a dashboard from waiting on a data warehouse. One database could handle the small set of synthetic patients here. With millions of health plan members, each kind of work would get in the way of the others.

### Infrastructure as code

Terraform was new to me on this project. It describes almost everything running on Google Cloud: about 50 resources, from the FHIR store to the permissions each service gets. Claude wrote the first version, and I added the private network.

[Prior Auth](/projects/prior-auth/) is a useful contrast. Its Azure resources were set up by hand, and once they were deleted to save money, there was no quick way to bring them back. Here, the setup lives in files that can be reviewed, and Terraform shows what will change before anything is applied.

Terraform and the CI/CD pipeline have separate jobs:

- **Terraform sets up the environment.** GitHub Actions checks that the files are valid on every pull request, but applying a change is a manual step.
- **GitHub Actions ships the code.** It runs the tests on every pull request. Merging to the main branch redeploys only the services that changed, using short-lived credentials instead of stored keys.

## Decisions and tradeoffs

- **Safe to run twice.** Cloud messages can arrive more than once, so processing is idempotent: an upsert updates the existing record instead of creating a duplicate.
- **PostgreSQL costs money even when idle.** The other services can scale down to zero, but the dashboard needs filtering and totals that a relational database handles well.

## Known limitations

- **The breast cancer screening age range is out of date.** The query uses 50 to 74, but the HEDIS range now starts at 40.
- **The measures are simplified.** They don't include the official exclusions or code lists.
