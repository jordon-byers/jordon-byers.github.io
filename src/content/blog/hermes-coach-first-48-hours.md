---
title: "I Built an AI Accountability Coach on GCP. The First 48 Hours."
description: "Setting up Hermes Agent on a GCP VM as a coding and career coach, and using it as a sounding board while working on a FHIR care gap pipeline."
date: 2026-11-30
tags: [agents, hermes, google-cloud, gemini, fhir]
---

Hermes and OpenClaw are two of the most popular open-source personal agents right now. For a while it seemed like everyone was buying a Mac Mini and putting OpenClaw on it. I'd wanted to experiment with one, specifically as a coding and career coach. I'm also learning cloud, GCP in particular, so building on GCP made sense, with the option of building my own agent from scratch down the road. I chose Hermes for its learning loop and cross-session memory: it's designed to get better the longer it runs.

## The build

I opened a PowerShell terminal and got to work, using the gcloud CLI to provision a project, link a billing account, and spin up a small Compute Engine instance. Then I installed Hermes and configured it with `gemini-3.8-flash` as the model, using an API key from Google AI Studio. I set up Telegram, created a bot with BotFather to relay messages, and connected the two. Within minutes I had a personal agent replying in my Telegram chat.

![Architecture: Telegram as the personal interface, Hermes Agent on a GCP Compute Engine VM as the agent runtime with tools and persistent memory, and the Google Gemini API for LLM inference](../../assets/images/hermes-architecture.svg)

Afterward I realized I'd done the whole thing from one PowerShell window. There's no project folder anywhere. That's a strange feeling for someone used to opening a solution in an IDE.

## Designing the coach

The first conversation was about who it should be. We landed on this profile:

- **Role:** Daily coach & accountability partner.
- **Tone:** Direct, honest feedback, zero fluff.
- **Focus:** Java, GCP, building leverage with AI tooling, and bridging from facilities into software engineering, ideally in healthcare.

I connected it to my GitHub profile, and we agreed on three responsibilities:

**1. Honest trajectory tracking.** This is the important one. I want a second set of eyes on my progress, making sure what I'm doing actually puts me on the path I'm aiming for.

**2. Low-friction evening check-ins.** A quick note on what I did or didn't get done. I work a full-time day job, so this gives the agent a realistic picture of my output instead of an idealized one.

**3. Weekly briefings, Sundays at 9 AM,** on the latest in agentic development and healthcare. ChatGPT started doing this for me on its own and I found it valuable, so it seemed like an obvious feature to bring over.

## Day one in practice: using it as a sounding board

The main project I'm working on is a FHIR care gap analysis pipeline. On Sunday I reviewed a feature that Claude Code built under my direction a while back: it publishes every evaluated care gap back to the FHIR store as a `DetectedIssue`, a simplified version of the Da Vinci DEQM gaps-in-care exchange pattern. I hadn't fully dug into it since, so I talked through what I found with my agent:

- The data lands in two places: the FHIR store and BigQuery.
- Each `DetectedIssue` gets a deterministic resource ID (`caregap-<measure>-<patient>`). That keeps the write idempotent under Pub/Sub redelivery, matching the pipeline's end-to-end idempotency contract.
- A closed gap is modeled as a `mitigation` entry, so the resource only ever takes two shapes.

An open gap:

```json
{
  "resourceType": "DetectedIssue",
  "id": "caregap-<measure>-<patient-id>",
  "status": "final",
  "code": {
    "coding": [
      {
        "system": "https://github.com/jordon-byers/fhir-care-gap-pipeline/CodeSystem/care-gap-measure",
        "code": "COL_SCREENING",
        "display": "Colorectal cancer screening"
      }
    ],
    "text": "Colorectal cancer screening"
  },
  "patient": { "reference": "Patient/<patient-id>" },
  "identifiedDateTime": "2026-11-29",
  "detail": "Open care gap: no qualifying service found in the measurement window."
}
```

A closed gap:

```json
{
  "resourceType": "DetectedIssue",
  "id": "caregap-<measure>-<patient-id>",
  "status": "final",
  "code": {
    "coding": [
      {
        "system": "https://github.com/jordon-byers/fhir-care-gap-pipeline/CodeSystem/care-gap-measure",
        "code": "CDC_A1C",
        "display": "Diabetes: HbA1c testing"
      }
    ],
    "text": "Diabetes: HbA1c testing"
  },
  "patient": { "reference": "Patient/<patient-id>" },
  "identifiedDateTime": "2026-11-29",
  "detail": "Care gap closed: qualifying service on record.",
  "mitigation": [
    {
      "action": { "text": "Qualifying service performed" },
      "date": "2026-06-27T00:00:00+00:00"
    }
  ]
}
```

When I looked at the same data in BigQuery, the table had 328 columns, almost all of them sparsely populated. The agent explained why: the Healthcare API's BigQuery export maps the entire HL7 FHIR schema for the resource, whether you use a field or not.

Stepping back to the codebase as a whole, one principle clicked for me: you never run HEDIS-style population queries against a transactional FHIR server, and you never serve low-latency dashboard reads from a data warehouse. That's why the pipeline has three data stores: the FHIR store as the clinical source of truth, BigQuery for analytics, and Postgres to serve the dashboard. Following that thread led me to CQRS, the pattern of separating read and write models.

I also worked through the math behind HEDIS measures, using breast cancer screening as the example:

- **Denominator:** women 40–74 (the range expanded from 50–74 in HEDIS MY 2025)
- **Numerator:** those with at least one mammogram between October 1 two years before the measurement year and the end of the measurement year

Along the way I kept running into interesting distractions: new tools, sites, sample notebooks. Instead of chasing them, I had the agent file them in an "explore-later" list.

By Sunday afternoon my attention was fading. Reading code only gets you so far before your eyes glaze over, so we pivoted to something active: shipping a feature. I picked an item from the project roadmap. The app was running everything on the default network, with Cloud SQL on a public IP. I built a custom VPC and subnet in Terraform and moved Cloud SQL to a private IP. More on that in the next post.

## Observations after two days with a personal agent

It's early, and Hermes needs time to get to know you. My first weekly brief arrived on schedule and was helpful, on par with what I've come to expect from ChatGPT's briefs. Day to day, it mostly feels like working with any LLM. The difference I'm betting on is the layer on top: an agent that remembers my goals, checks in every evening, and tells me honestly whether I'm on track. Ask me again in a month.

Next up: a few weeks of daily use, then building my own version from the ground up with Java ADK on Vertex AI.
