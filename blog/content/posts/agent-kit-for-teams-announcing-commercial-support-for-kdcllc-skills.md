---
title: "Agent Kit for teams: announcing commercial support for kdcllc/skills"
seoTitle: "Agent Kit for teams: commercial support for kdcllc/skills"
description: "agent-kit and the kdcllc/skills pack stay free under MIT. King David Consulting LLC now offers paid adoption sprints, support and workshops for teams."
slug: "agent-kit-for-teams-announcing-commercial-support-for-kdcllc-skills"
datePublished: "2026-12-25"
tags: ["agentic ai","agentic ai development","forward-deployed engineer","forward deployed engineering","orchestration"]
cover: "/images/9b3c0ee2f237.webp"
coverAlt: "Agent Kit for teams: announcing commercial support for kdcllc/skills"
relatedServices: ["/agent-kit"]
---

Starting today, King David Consulting LLC offers paid adoption, support and training for agent-kit and the rest of the [kdcllc/skills](https://github.com/kdcllc/skills) pack. The skills stay free and MIT-licensed. What’s new is that your team can now hire the people who built them to get it working in your repositories.

Over the last three months, agent-kit went from v1.0 to v2.9 and shipped every project in my own portfolio. If you’ve wondered whether someone could set it up for your team, the answer is now yes, and the waitlist opens at [kingdavidconsulting.com/agent-kit](https://kingdavidconsulting.com/agent-kit).

## What agent-kit does

agent-kit turns one AI coding assistant into a small, disciplined engineering team. You install it with one command, and it works in Claude Code, Cursor, GitHub Copilot and OpenAI Codex.

- **An orchestrator** reads your goal and breaks it into tasks.
- **Workers** (implementer, test-writer, terminal, diagnostician) each build one task in a fresh context, so they don’t drift.
- **Skeptical evaluators** check every result against written criteria. Nothing is marked done until an independent evaluator passes it.

![How agent-kit runs a feature: goal, orchestrator, workers, evaluators, then pull request](/images/bc9438d2347a.webp)

Failed work goes back to a worker with the evaluator’s notes. Passed work moves on to your normal pull request and CI. `/agent-kit` reads your repo and writes agents tailored to your stack. `/feature` then ships work through that loop.

```bash
npx skills add kdcllc/skills --skill agent-kit
/agent-kit
/feature add rate limiting to the upload endpoint
```

## Free stays free

The whole skills pack stays MIT: agent-kit, agent-composer, orchestration-advisor, software-design, the Terraform-Azure skills, azure-rbac-least-privilege and the rest. No feature is held back to push you toward a paid plan.

What you can now pay for is time and judgment:

- **Agent Kit Adoption Sprint.** In 2–3 weeks we install agent-kit in your repo, tune the model map and dispatch budgets for your budget, wire evaluator gates into CI, and hand over a working `/feature` loop your team understands.
- **Team support retainer.** Monthly help through agent-kit upgrades, a version-pinning policy, private Q&A and a response time you can plan around.
- **Workshops.** Half-day or full-day hands-on sessions on agentic delivery, run remotely or on site.
- **Sponsors.** If the free pack saves you time, GitHub Sponsors keeps it maintained.

![Open-core model: kdcllc/skills stay free under MIT; teams pay for sprints, support and workshops; ministries get discounts](/images/e0433bd31b6b.webp)

Built with it, in public Everything below was shipped with agent-kit, and all of it is public on GitHub. • fin-app is a local-first, double-entry finance desktop app (Tauri, React, SQLite). It reached v0.45 with signed auto-updates in about three weeks. • moedim-book-platform is a personalized children’s book platform on Azure, with accounts, Stripe orders, an image pipeline and Terraform-gated deploys. • shir and shoresh are an offline Hebrew and English chord manager and a Hebrew word-roots PWA. • data-broker-removal is a Microsoft Agent Framework reference on Azure Container Apps. The same method gets tuned to your stack, your CI and your team’s review habits. How to work with us There are five steps, and the first one is free.

1. Try it. Install agent-kit and run /feature on a small task.
2. Join the waitlist at [kingdavidconsulting.com/agent-kit](http://kingdavidconsulting.com/agent-kit). It’s five quick questions about your team, your tools and what you want agents to deliver.
3. Talk. Within two business days, good fits get a link to book a 30-minute call.
4. Sprint. A fixed-scope, 2–3 week adoption sprint in your repository.
5. Stay supported. Move to the monthly retainer, or keep going on your own with the free pack.

For ministries and nonprofits Churches, ministries and nonprofits with small tech teams can ask about the ministry edition, which offers discounted or donated sprints and workshops. Pick “Ministry or nonprofit” on the waitlist form.

[Join the waitlist](https://kingdavidconsulting.com/agent-kit) If your team is using AI coding agents and wants them to ship reliably.
