---
stack: [React 19, TypeScript, Mantine, React Router, Vite, .NET 8 Web API, Entity Framework Core, SQL Server]
liveUrl: https://c-vx-mantine-ui-knwx.vercel.app/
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

When independent people work on a project together and are paid in tokens, everyone needs to agree on who approves what, how much budget is left, and when work counts as done. This platform puts those rules into the workflow.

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

- Add automated unit and integration tests
- Record an audit log of every status change
- Send email notifications for approval requests
- Replace polling with live updates
