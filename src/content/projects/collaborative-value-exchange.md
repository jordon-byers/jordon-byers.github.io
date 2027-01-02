---
stack: [React 19, TypeScript, Mantine, React Router, Vite, .NET 8 Web API, Entity Framework Core, SQL Server]
liveUrl: https://c-vx-mantine-ui-knwx.vercel.app/
fullWidthMedia: true
media:
  - image: ../../assets/images/cvx2.jpeg
    alt: Milestones table for a project, listing each milestone's assignee, acceptance, approval status and token payout
    caption: Project milestones, with assignee, approval status and token payout
  - image: ../../assets/images/cvx1.jpeg
    alt: Searchable directory of collaboratives, each shown as a card with a logo and short description
    caption: Collaborative directory
  - image: ../../assets/images/cvx3.jpeg
    alt: Profile page for a collaborative, showing its description, status, location, skills and experience
    caption: Collaborative profile
---

## The problem

New ventures often run on people's time and skills before there's money to pay them. My client sees traditional venture capital as too extractive and wanted an alternative, where the people who do the work can earn more of what they build. The idea is similar to [Slicing Pie](https://www.chicagobooth.edu/review/how-split-equity-without-drawing-blood), a model that divides ownership by what each person contributes.

That only works if people trust the numbers. Everyone needs to agree on who approves what, how much budget is left, and when work counts as done. This platform puts those rules into the workflow and pays contributors in tokens.

## My role

The first version was built with Softr and Airtable, and the project had outgrown them. Members, projects, milestones and payouts all depend on each other, which is exactly what a relational database is for. I pushed to rebuild it with React, .NET and SQL Server.

Working from diagrams and architecture documents, I designed the interface in Figma, then built the front end and the API. AI was a pair programmer here, and I wrote most of the code by hand.

It was also a project of firsts: React, TypeScript and .NET's minimal APIs, after using MVC for [Bike eStore](/projects/bike-estore/). I chose Mantine, a library of ready-made React components, to spend less time on buttons and forms and more on the workflow.

## How it works

The platform has three levels, each with its own approvals:

| Level | Who runs it | What they approve |
| --- | --- | --- |
| Network | Network admin | New users and proposed collaboratives |
| Collaborative | Collaborative admin | Projects, and oversees members and the token treasury |
| Project | Project admin | Completed milestones |

Members accept invitations, complete the milestones assigned to them, and track their tokens in a wallet. Collaboratives also have a services agreement, shown in a page-by-page viewer that tracks when the reader reaches the end.

## Decisions and tradeoffs

- **Balances are calculated, not stored.** The API works out token balances on each request, so a saved total can't drift out of step with the milestones behind it. The cost is more work per request.
- **Milestones move through defined states.** Work goes from draft to submitted, then is approved or declined. Declined work can be resubmitted.
- **The dashboard polls every 30 seconds.** That keeps it reasonably fresh without the extra infrastructure WebSockets would need, but updates aren't instant.

## What I'd do next

- Extend the automated tests, which only cover token releases today
- Record an audit log of every status change
- Send email notifications for approval requests
- Replace polling with live updates
