---
title: "I Built My First AI Agent This Weekend (It Took Two Languages)"
description: "A hands-on account of debugging a Vertex AI model and location mismatch, building a small Java ADK agent, and learning to probe instead of guess."
date: 2026-11-23
tags: [agents, adk, google-cloud, vertex-ai, java, python]
---

This weekend I started the **Deploy Production-Ready Agents** course in Google's GEAR program. The course starts from a simple idea: not everyone who builds an agent is a DevOps engineer, so Google wants deploying one to be nearly a single command, using the Agent Development Kit (ADK) and Agent Runtime.

On paper, the architecture is about as simple as it gets:

```
Your Agent Code (agent.py)
    ↓
adk deploy agent_engine
    ↓
Google Cloud Agent Runtime
    ├── Container (auto-created)
    ├── VertexAiSessionService (auto-configured)
    ├── Scaling (automatic)
    └── Endpoint (public URL)
```

You write the agent, run one command, and Google takes care of the container, session state, scaling and endpoint. The first exercise is a simple weather agent in Python, deployed like this:

```bash
adk deploy agent_engine \
    --project=my-gcp-project \
    --region=us-central1 \
    --display_name="My Agent" \
    /path/to/agent
```

That's what it looks like on paper. Here's what actually happened.

## What broke

**1. The course was already out of date.** The original command included `--staging_bucket`. That flag is now deprecated, and the current guidance is to leave it out. It's a small thing, but it was my first sign that the platform was changing faster than the course material.

**2. Every model I tried returned 404.** The lab's code used `model="gemini-model-latest"`, and the deployment failed with this:

```
google.genai.errors.ClientError: 404 NOT_FOUND
Publisher model `.../locations/us-central1/publishers/google/models/gemini-model-latest`
was not found or your project does not have access to it.
```

I tried `gemini-flash-latest`, then `gemini-2.5-flash`, then a 3.x model. Every one returned the same 404. I checked Google's model locations page, and for US regions the 2.5 family looked like the only option, but those models had already been retired. What I'd missed is that the page has **separate tabs for United States and Global locations**. I'd been reading the US tab. On the Global tab, every current model is available.

**3. I couldn't find the answer from the command line.** I expected some gcloud command that would list which models a region offers. Both `gcloud ai models list` and `gcloud ai-platform models list` returned zero results. Those commands list models *you've uploaded* to your own registry, not Google's own models.

## Changing direction: Java

I was stuck, so I stepped back and asked what I'm actually trying to do. I'm aiming at enterprise Java development, so I set the Python lab aside and built an agent with the [ADK Java quickstart](https://adk.dev/get-started/java/).

The agent is small. It answers "what time is it in ___?" by calling a Java method as a tool:

```java
@Schema(description = "Get the current local time for a given city")
public static Map<String, String> getCurrentTime(
    @Schema(name = "city", description = "Name of the city to get the time for") String city) {
    ZoneId zone = findZone(city);
    // ...format and return the time, or a structured error for unknown cities
}
```

Small or not, the basic pattern is all there: the model decides on its own to call a function I wrote, reads the structured result and turns it into an answer.

The quickstart has you use a **Gemini API key** from Google AI Studio. Working through it, I realized there are really two separate ecosystems:

| | Gemini API (AI Studio) | Vertex AI |
|---|---|---|
| Endpoint | `generativelanguage.googleapis.com` | `aiplatform.googleapis.com` |
| Auth | API key | IAM + Application Default Credentials |
| Fit | Fast prototyping | Enterprise / production |

The API key worked right away. Then I switched to Vertex AI, because that's where enterprise work happens:

```
GOOGLE_GENAI_USE_VERTEXAI=TRUE
GOOGLE_CLOUD_PROJECT=hello-time-agent-123
GOOGLE_CLOUD_LOCATION=global
```

With the location set to `global`, the Java agent ran on Vertex AI, authenticated through IAM, with no API key. That gave me my first real clue about the Python problem.

## Back to Python: the actual fix

I took that clue back to the Python lab and worked through it with Claude Code in VS Code. Instead of guessing model names, we wrote a short probe script. It takes a location, tries a list of candidate models there, and reports which ones actually answer:

```python
"""
Probe which Gemini models respond in a given Vertex AI location.

Usage:
    GOOGLE_CLOUD_PROJECT=... python probe_models.py [location]
Location defaults to us-central1.
"""
import os
import sys

from google import genai

location = sys.argv[1] if len(sys.argv) > 1 else "us-central1"
client = genai.Client(
    vertexai=True,
    project=os.environ["GOOGLE_CLOUD_PROJECT"],
    location=location,
)

candidates = [
    "gemini-3.8-flash",
    "gemini-3.7-flash",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
    "gemini-2.5-flash",
    "gemini-flash-latest",
]

print(f"Probing location: {location}")
for model in candidates:
    try:
        client.models.generate_content(model=model, contents="hi")
        print("OK  ", model)
    except Exception as e:
        print("FAIL", model, "-", str(e)[:100].replace("\n", " "))
```

Running it once with `us-central1` and once with `global` made the problem clear. The 3.x models answered only from `global`. The 2.5 models and `gemini-flash-latest` failed in both.

So I'd been fighting **two problems at once**, and both produced the same 404:

1. **The model name.** The lab's `gemini-model-latest` didn't resolve, and neither did the other aliases I tried. Pinning a specific version, `gemini-3.8-flash`, did work.
2. **The location.** Even a valid model fails if you call it from `us-central1`. The newer models are served from `global`.

Fixing either one alone still failed, which is why everything I tried returned the same error.

The location fix took some care, because you can't deploy an agent to `global`. Agent Runtime needs a real region. The agent has to *live* in `us-central1` and *call its model* from `global`. The fix is one line at the top of `agent.py`:

```python
import os

# Model calls go to the global endpoint (these models return 404 in us-central1).
# The agent itself is still deployed to us-central1. Set before the model client is created.
os.environ["GOOGLE_CLOUD_LOCATION"] = "global"

from google.adk.agents import LlmAgent

root_agent = LlmAgent(
    model="gemini-3.8-flash",
    name="weather_agent",
    # ...
)
```

### Why this line doesn't break the deployment

At first this looked like it should conflict with my shell, which still has `GOOGLE_CLOUD_LOCATION=us-central1`. The explanation is that **every process gets its own copy of the environment.** `os.environ` in Python is that process's copy. Changing it never touches the shell that launched it.

Three separate processes are involved, and each needs a different value:

```
1. My terminal (deploy)      → us-central1  → where the agent lives
2. The agent on Google's     → global       → where the model is called
   servers (loads agent.py)    (set by that one line, inside that process only)
3. My test script (local)    → us-central1  → finds the deployed agent
```

The shell variable decides where the agent lives, and the line in `agent.py` decides where the model is called. They never conflict because they're in separate processes. Once I saw it that way, the fix made sense.

## What I'm taking from it

- **When the same error has two causes, fixing one still fails.** I spent hours swapping model names when the location was also wrong, and the reverse. Testing systematically is what separated the two.
- **Probe, don't guess.** A 30-line script that tested each model in each location gave me the answer faster than hours of reading docs. I'm keeping it in my toolkit.
- **Pin model versions.** `-latest` aliases are convenient until they don't resolve. In production I want to know exactly which model I'm calling.
- **Environment variables belong to a process, not to your machine.** Knowing which process reads which value is a core skill in cloud work.
- **Read the docs and the error messages closely.** The answer was on Google's page the whole time, one tab over from where I was looking. The error message even named the exact location it was calling. Both clues were there. I just wasn't looking carefully enough yet.
- **When you're stuck, step back and look at the bigger goal.** The Java detour wasn't giving up on the Python lab. It's where I found the clue that fixed it.

## Next

Next in the GEAR course is deploying a multi-agent workflow: an intake agent, three fact-checkers running in parallel and a quality loop that keeps refining the content until it passes a score threshold. After that I want to add tracing so I can see what an agent is actually doing in production.
