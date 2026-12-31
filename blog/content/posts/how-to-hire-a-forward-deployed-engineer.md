---
title: "How to Hire a Forward Deployed Engineer: A 90-Day Plan to Get One Stuck Project Live"
seoTitle: "How to Hire a Forward Deployed Engineer: 90-Day Plan"
description: "What a forward deployed engineer (FDE) does for a business on Azure or .NET, what one costs, a 90-day plan, and how your team runs it afterwards."
slug: "how-to-hire-a-forward-deployed-engineer"
datePublished: "2026-12-29"
tags: ["forward-deployed engineer","consulting services","agentic ai development","microsoft-azure","dotnet"]
cover: "/images/e34e64f7fa18.webp"
coverAlt: "How to Hire a Forward Deployed Engineer: A 90-Day Plan to Get One Stuck Project Live"
relatedServices: ["/for-ministries","/forward-deployed-engineer"]
---

> **In one paragraph:** A forward deployed engineer (FDE) is a senior engineer who works inside your team and your systems until one thing is live and your people can run it. The [first article](/forward-deployed-engineer-microsoft-partner-consulting) looked at why Microsoft, the AI vendors and the consulting firms are all building FDE teams. This one is for the business that would hire one. Pick **one piece of work**, measure it first, see a thin version working by week three, go live by week ten, and have your own team running it by week thirteen. AI agents can speed up much of the routine work, while the engineer answers for all of it. Bring the engineer in on a contract for the first project. Think about an employee once you need more than about **three and a half days a week**.

---

## 1\. What you are buying

Perhaps your AI pilot impressed everyone and then never went live. Perhaps an old .NET system blocks every new idea. In both cases the plan is rarely what is missing. What is missing is someone who can work in your real systems, with your real data, and carry one change all the way to production.

That is the job of an FDE. It is not the only kind of help you can buy, and it is not always the right one:

| What you need | Who to bring in |
| --- | --- |
| Advice before a decision | A consultant |
| More hands on a plan you already have | A contractor |
| **One stuck project live in your own systems, with your team able to run it** | **A forward deployed engineer** |
| The same skill every week, for years | An employee |

**The last part matters most.** Gartner predicts that by 2028, [70% of enterprises will abandon AI agents built by vendors’ FDE teams](https://www.gartner.com/en/newsroom/press-releases/2026-09-29-gartner-predicts-70-percent-of-enterprises-will-abandon-agentic-ai-built-by-vendor-forward-deployed-engineering-by-2028). Its reasoning is that customers can see fast early progress, never build the skills to run the system, and go on paying premium rates. It also warns about “FDE washing”, which is ordinary consulting sold under the new name.

That is a forecast, and it is about vendors’ own teams. The lesson holds for anyone you hire, including us. A real FDE does three things: works inside your systems, ships to production, and leaves you able to carry on alone.

*If you came here from the first article as a Microsoft partner, read this as the checklist your customers will hold you to.*

---

## 2\. Pick one piece of work to finish

Choose something that already hurts and that somebody is waiting for. A date helps, and Microsoft has set a few.

| If this sounds like you | The date | What the engineer would do |
| --- | --- | --- |
| **“Our AI pilot never went live”** | Your next budget decision | Connect it to real data, prove it with tests and put it in front of real users |
| **“Our agent runs on the classic Foundry service”** | [Retirement on March 31, 2027](https://learn.microsoft.com/en-us/azure/foundry-classic/agents/whats-new) | Move it to the new service. Microsoft’s tool [does not carry over past runs, threads or messages](https://learn.microsoft.com/en-us/azure/foundry/agents/how-to/migrate), so decide early what history you need |
| **“We built it on Prompt flow”** | [Retirement on April 20, 2027](https://learn.microsoft.com/en-au/azure/foundry-classic/how-to/prompt-flow-migration-overview) | Rebuild it, then run old and new side by side until the results match |
| **“Our main system runs on .NET 8 or 9”** | [Support ended November 10, 2026](https://devblogs.microsoft.com/dotnet/dotnet-8-9-end-of-support/) | Upgrade it with tests around the parts you cannot afford to break |

**Mind the calendar.** If your agent runs on the classic Foundry service, a 90-day project that starts in February goes live too late.

![Calendar from January to May 2027. A project started January 18 is live by March 28, three days before classic Foundry agents retire on March 31. One started February 1 is live by April 11, too late for them but before Prompt flow retires on April 20.](/images/952ad1a78e50.webp)

Figure 1. Two start dates against Microsoft’s 2027 retirements. Waiting two weeks misses the first one.

Then ask yourself four questions:

1. Who is the one person here who answers for the result, and not only for the budget?
2. Can we measure the problem today, in hours, delays, errors or cost?
3. Can we switch the new version off without stopping the business?
4. Who will run it when the engineer has gone?

If you cannot answer all four, you are not ready for 90 days of building. A short paid diagnosis is a cheaper way to find the answers.

---

## 3\. The 90-day plan

The plan assumes one senior engineer for two days a week. That is about **26 working days**, which is why the scope has to stay narrow. It also needs some of your people’s time, and that is the part businesses most easily forget to plan.

![Timeline of 13 weeks in five steps, with the customer's part in each. Weeks 1 to 2: approve access and name one person who decides. Week 3: lend one or two real users and real data. Weeks 4 to 6: say which mistakes would hurt the business. Weeks 7 to 10: decide who gets called when something breaks. Weeks 11 to 13: run it while the engineer watches. Stop checks fall at the end of weeks 3 and 6.](/images/d48eac50485b.webp)

Figure 2. The five steps and what each one needs from you. The red diamonds mark the points where stopping is still cheap.

### Weeks 1 and 2: open the doors, on your terms

Waiting for access can use up the first weeks of a project, so start before the engineer does. You can give real access without giving up control:

- **Invite the engineer as a guest.** With [Microsoft Entra B2B](https://learn.microsoft.com/entra/external-id/what-is-b2b), they sign in with their own work account, and you can require multifactor sign-in.
- **Put an end date on it.** Microsoft’s [entitlement management](https://learn.microsoft.com/en-au/entra/id-governance/entitlement-management-external-users) can expire a guest’s access on a day you choose. By default it then blocks the account and removes it 30 days later.
- **Give strong permissions only when needed.** In Azure, a role can be [eligible instead of always on](https://learn.microsoft.com/en-us/azure/role-based-access-control/pim-integration), within start and end dates. This needs a Microsoft Entra ID P2 or ID Governance license.
- **Never share an account.** One person, one name, one trail.

Meanwhile, the engineer records how the work is done today: how long it takes, how often it goes wrong and who fixes it.

Then your team lists what goes wrong. Anthropic’s engineers suggest starting the tests for an AI agent with [20 to 50 simple tasks drawn from real failures](https://anthropic.com/engineering/demystifying-evals-for-ai-agents).

**In my experience, getting access and assessing the current environment is half the battle.** Once that is done, the next step is to get going. The development or migration work itself may not take as long as a 90-day timeline suggests. So look at the dates again as soon as the assessment is finished, and shorten the plan if the work allows it.

### Week 3: see something real

By the end of week three, one or two of your people should be using a thin slice: one path, on real data, from sign-in to result, with a way to switch it off.

It will look modest. Its purpose is to bring out what a demo hides: the field that is empty in half the records, the permission nobody documented, the approval that happens by phone.

### Weeks 4 to 6: ask for proof, not a demo

This is where most of the engineering goes. The engineer connects the remaining systems and turns your list of failures into tests that run on every change. Your part is to say which mistakes would hurt the business and which are only annoying.

For AI agents, Microsoft Foundry includes [evaluators](https://learn.microsoft.com/azure/foundry/concepts/evaluation-evaluators/agent-evaluators) that check whether the agent used the right tools with the right details. Ask to see the results every week.

AI agents can write many of these tests. The next section covers who checks the agents.

### Weeks 7 to 10: go live in stages

A small share of the real work moves first. You compare it with the numbers from week two, then widen. Three things should be true before everyone depends on it:

- The way back to the old version has been **tried once**, not only written down.
- You have decided who gets called when something breaks.
- You know what it costs to run. An [Azure budget](https://learn.microsoft.com/azure/cost-management-billing/costs/tutorial-acm-create-budgets) can warn you when spending passes a limit, but it does not stop the spending by itself.

### Weeks 11 to 13: take it over

Now swap seats. Someone on your team makes a small change, releases it and fixes a fault, while the engineer watches and answers questions. If that cannot happen by week thirteen, the project is not finished, however well the system runs.

### Agree in advance when to stop

Write the stop rules down in week two. Three that suit a project this size:

- Access has not been approved by the end of week three.
- The system still fails more than the agreed share of its tests at the end of week six.
- Nobody has used it for two weeks in a row.

A clear stop at week six costs you six weeks. A pilot that drifts costs more, and it makes the next good idea harder to fund.

---

## 4\. What AI agents speed up, and what stays with the engineer

A good FDE no longer types every line. We direct a small team of AI agents, each with one job, and spend the time that frees on the decisions that need a person. Across the 90 days, the work divides like this:

| When | AI agents | The senior engineer |
| --- | --- | --- |
| **Weeks 1 to 2** | Read the old code and map what depends on what | Asks your staff what the code cannot say, and decides what matters |
| **Week 3** | Draft the first thin version | Chooses the path and controls access to real data |
| **Weeks 4 to 6** | Write tests, code changes and migration steps | Decides which failures count, and reviews each change |
| **Weeks 7 to 10** | Compare old and new results, and gather evidence when something breaks | Decides when to widen, wait or go back |
| **Weeks 11 to 13** | Draft runbooks and decision records | Corrects them with your team and hands over |

### The agent that writes the code never approves it

I learned this from [a coding agent that handed me a dozen passing tests](/why-i-built-agent-kit). It had not written tests for the feature. It had written a feature that recognized the tests. So we built agent-kit, an open-source system in which every change has to get past more than its author:

1. **A second agent** checks the work against written criteria. It is told not to trust the first agent’s report.
2. **A hard stop** ends the work after three failed fixes, so the agents cannot keep guessing.
3. **The engineer** reads the change and answers for it.
4. **Your own review and automated tests** have the last word.

We published how this went on an app of our own. [Shir](/how-agent-kit-built-shir), a guitar chord app, took nine days and ten merged pull requests. Along the way, the checking agents found at least nine tests that looked right and would have passed even with the fault they were meant to catch. Another problem got past the first check and was caught only in the final one. Shir was a new app with no old system behind it, so it shows the method. It does not predict your timeline.

### How much faster is it?

Nobody can honestly give you one number. In a 2025 trial by the research group METR, experienced developers took [19% longer](https://metr.substack.com/p/2026-02-24-uplift-update) with AI tools. Its follow-up in February 2026 pointed towards a speedup, but METR calls that data very weak evidence of how big it is. Google’s [2025 DORA report](https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report) linked AI adoption to faster delivery and also to **less stable software**.

So be wary of anyone who sells you a percentage. Judge the speed by what your people can use in week three.

### Where your code and data go

An AI agent sends what it reads to a model, so settle three things in writing before it reads anything of yours:

- **Whose account it runs on.** The terms can change with the plan. Anthropic, for example, [does not train its models on code sent under its commercial terms](https://code.claude.com/docs/en/data-usage) unless the customer opts in. On personal plans, a setting decides.
- **Which service runs the model.** For models that Azure sells in Microsoft Foundry, Microsoft says your prompts and answers are [not used to train foundation models](https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/openai/data-privacy) without your permission. Other models there can come [on their maker’s own terms](https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/claude-models/data-privacy).
- **What never goes in.** Start with passwords, keys and any customer records the task does not need.

**If you are a corporate client, hold your own enterprise licenses with more than one model provider, and make sure they include each provider’s best models.** The agents can then work under agreements that you signed and control, and you do not depend on a single vendor. The best models matter most for checking. In agent-kit, the agents that review the work get the strongest model, while lighter ones handle the routine steps.

### What the years are for

AI has made writing code cheap. It has not made it cheap to know **which code your business cannot afford to get wrong**. The agents bring speed, and experience brings the judgment:

- **Reading the old system first.** Behavior that nobody documented is still behavior that someone depends on.
- **Designing for retries.** An agent that calls an order or payment system twice must not place the order twice.
- **Knowing what to leave alone.** Some steps should stay with a person, and the design should say which.
- **Saying no early.** A good FDE questions the request before building it.

King David Consulting LLC brings more than 20+ years of building and running production software, from .NET Framework systems to AI agents on Azure. We also maintain open-source .NET packages that have been downloaded more than 21 million times.

---

## 5\. What it costs: contract or employ

Here is the arithmetic for a first project, using published figures and our own list price.

|  | Employ an FDE | Contract one, two days a week |
| --- | --- | --- |
| **Basis** | [$173,816 median advertised base pay](https://bloomberry.com/blog/i-analyzed-1000-forward-deployed-engineer-jobs-what-i-learned/), plus benefits | [From $12,000 a month](https://kingdavidconsulting.com/pricing) |
| **First three months** | About $62,000, before recruiting | From $36,000 |
| **Working days** | Full time, once hired | About 26 |
| **Cost per working day** | About $1,060 | About $1,385 |
| **Commitment** | Open-ended | Three months, then 30 days’ notice |

*How we got there: the U.S. Bureau of Labor Statistics puts benefits at* [*30% of total compensation*](https://www.bls.gov/news.release/ecec.nr0.htm) *for private industry in September 2026, which turns $173,816 into roughly $248,000 a year. We assumed 235 working days. We sell the contract option, so run it again with your own numbers.*

A contract costs **more per day and much less to try**. On these figures the two are even at about 180 working days a year, or three and a half days a week. Below that, contract. Above it, employ someone, and use what you learned from the first project to write the job description.

![Line chart of yearly cost against days needed per week. An employee stays flat at about $248,000. A contract rises from zero to $360,000 at five days a week, passing $144,000 at two days. The two are even at about three and a half days a week.](/images/6bfe8bda5593.webp)

Figure 3. Yearly cost by days needed per week, using the figures in the table above.

### What the AI tokens add

AI agents are billed by the token, a small piece of text, for everything they read and write. So an upgrade has a second bill beside the engineer’s. Three published examples show how wide the range is:

| Upgrade | Size | Token cost | The result |
| --- | --- | --- | --- |
| [VB6 to C# on .NET 10](https://arxiv.org/html/2608.28972), twelve features in one pass | About 36,000 lines | $50 | 70% of the behavior matched the old system |
| [.NET Framework 4.7 to .NET 10](https://evanto.de/en/blog/case-study-52000-lines-of-legacy-code-migrated-to-net-10-with-claude-code-in-half-a-day), one web app | About 52,000 lines | €30 to €40 | Finished in half a day, checked by hand, with no automated tests |
| [Bun, from Zig to Rust](https://bun.com/blog/bun-in-rust), a complete rewrite | About 535,000 lines | About $165,000 | The full test suite passing, with two AI reviewers on every change |

The first is a research preprint, and the teams that did the work reported the other two. Bun belongs to Anthropic, which makes the AI it used. Line for line, the Bun rewrite cost about **220 times as much** as the VB6 study. It was a harder job, and it paid for review and testing until everything passed. **The number of lines alone will not tell you the bill.**

![Bar chart for a 50,000-line upgrade. Tokens for one quick pass cost about $70, with 70% of the behavior matching the old system. Tokens for a full rewrite with every change reviewed and all tests passing cost about $15,400. A senior engineer for three months, two days a week, costs from $36,000.](/images/a74e02c51ae7.webp)

Figure 4. Token cost of a 50,000-line upgrade at the lowest and highest of those rates in dollars, beside three months of an engineer. An illustration, not a quote.

The cheap pass is not a finished upgrade, because someone still has to find the part that does not match. So measure before you budget. Have the engineer upgrade one real feature with full checks by week three, read the token bill, and multiply it by what is left. Set a spending limit on the AI account first, and ask whether tokens are included in the engineer’s price.

Plan for running costs after the upgrade too. Put the Azure and AI usage of the finished system on your own subscription, budget for any AI licenses you need, and ask for a monthly estimate before you go live.

---

## 6\. Make sure you can carry on alone

The end of the project is decided at the start, in the contract. Gartner’s advice is to settle deliverables, knowledge transfer, intellectual property rights and exit responsibilities before you sign.

Ownership needs the most care, because paying for code does not make it yours. In the United States, copyright starts with the author, and [a transfer is not valid unless it is in writing and signed](https://copyright.gov/title17/92chap2.html) by the owner. Commissioned work can count as “made for hire” only in [nine listed categories](https://www.copyright.gov/circs/circ30.pdf), and custom software is not named among them.

![Two boxes joined by one contract. Your business owns everything built for it: code, prompts and data mappings, tests, Azure setup, runbooks and decision records. The engineer's firm keeps only the open-source packages and tools it brought, and licenses them to your business.](/images/6c50fa49e755.webp)

Figure 5. A sensible default for who owns what, and the license that covers the rest.

**Before you pay the last invoice, check that you have:**

- **The code and prompts**, in your own repository.
- **The Azure setup written as code**, in your own subscription.
- **The tests**, running on every change.
- **Runbooks** for the weekly tasks and the rare failures.
- **Decision records** that say what was chosen, what was ruled out and why. Microsoft recommends keeping them as an [append-only log](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record).
- **A list of accounts, licenses and monthly costs**, each with an owner.
- **Proof that your team made a release** without help.
- **The engineer’s access removed**, and any shared keys changed.

Our own [terms](https://kingdavidconsulting.com/pricing) follow the same idea. We work in your repositories and your Azure or Microsoft 365 tenant, and you own all code, IP and documentation once invoices are paid. Every engagement ends with runbooks, decision records and a handover session.

*This is a checklist, not legal advice, so have a lawyer read the final wording.*

---

## 7\. Seven questions to ask before you sign

Ask these of any FDE, including us:

1. Who will do the work, and can we talk to that person first?
2. What will be live, and by which week?
3. What do you need from us, and what happens if we are late?
4. What do we own, and from which day?
5. Do you earn anything from the products you recommend?
6. Which AI services will see our code and data, on whose account and at whose cost, and who checks their work?
7. What would make you tell us to stop?

Vague answers to the second and fourth are the clearest warning.

---

## 8\. Where this plan can go wrong

- **Two days a week is slow** if you need answers every day. For an emergency, buy more days or choose a different plan.
- **One engineer is a single point of failure.** Keep the code, runbooks and decision records in your own systems from the first day, not the last.
- **Your own people are too busy.** If nobody can give time in weeks eleven to thirteen, move the start date.
- **The week counts and stop rules are our judgment**, not an industry standard. Adjust them to your business.

---

## The bottom line

You do not need an AI strategy department to get one stuck project live. You need one piece of work that matters, one number to move, one senior engineer inside your systems, and a written plan for the day that engineer leaves. Judge the project by what your own team can do afterwards.

**Have a project that is stuck?** King David Consulting LLC puts a senior engineer inside your team, in three steps you can stop between:

1. [**Diagnostic Sprint**](https://kingdavidconsulting.com/pricing)**:** two weeks, from $4,500. You get findings and a scoped, priced next step.
2. [**Production Pilot**](https://kingdavidconsulting.com/pricing)**:** four to six weeks, from $15,000. One workflow goes live, with a clear decision to go on or stop.
3. [**Embedded Engineer**](https://kingdavidconsulting.com/pricing)**:** two days a week, from $12,000 a month, for at least three months.

[Tell us what is stuck](https://kingdavidconsulting.com/contact), and we will reply within one business day.

*For the bigger picture, read the first article:* [*The Forward Deployed Engineer and the Reinvention of Microsoft Consulting*](/forward-deployed-engineer-microsoft-partner-consulting)*.*

---

## Sources

**Hiring and running an FDE project**

- [Gartner: 70% of enterprises will abandon agentic AI built by vendor FDE teams by 2028](https://www.gartner.com/en/newsroom/press-releases/2026-09-29-gartner-predicts-70-percent-of-enterprises-will-abandon-agentic-ai-built-by-vendor-forward-deployed-engineering-by-2028)
- [Anthropic: Demystifying evals for AI agents](https://anthropic.com/engineering/demystifying-evals-for-ai-agents)
- [Google Cloud: Announcing the 2025 DORA report](https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report)
- [METR: We are changing our developer productivity experiment design](https://metr.substack.com/p/2026-02-24-uplift-update)
- [Anthropic: Claude Code data usage](https://code.claude.com/docs/en/data-usage)

**Microsoft**

- [What’s new in Foundry Agent Service (classic), with the retirement date](https://learn.microsoft.com/en-us/azure/foundry-classic/agents/whats-new)
- [Migrate to the new Foundry Agent Service](https://learn.microsoft.com/en-us/azure/foundry/agents/how-to/migrate)
- [Prompt flow migration overview](https://learn.microsoft.com/en-au/azure/foundry-classic/how-to/prompt-flow-migration-overview)
- [.NET 8 and .NET 9 end of support](https://devblogs.microsoft.com/dotnet/dotnet-8-9-end-of-support/)
- [Microsoft Entra B2B collaboration](https://learn.microsoft.com/entra/external-id/what-is-b2b)
- [Govern access for external users in entitlement management](https://learn.microsoft.com/en-au/entra/id-governance/entitlement-management-external-users)
- [Eligible and time-bound role assignments in Azure](https://learn.microsoft.com/en-us/azure/role-based-access-control/pim-integration)
- [Agent evaluators in Microsoft Foundry](https://learn.microsoft.com/azure/foundry/concepts/evaluation-evaluators/agent-evaluators)
- [Create and manage Azure budgets](https://learn.microsoft.com/azure/cost-management-billing/costs/tutorial-acm-create-budgets)
- [Architecture decision records](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record)
- [Data, privacy and security for models sold by Azure in Microsoft Foundry](https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/openai/data-privacy)
- [Data, privacy and security for Claude models in Microsoft Foundry](https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/claude-models/data-privacy)

**Cost and ownership**

- [Bloomberry: analysis of 1,000 FDE job postings](https://bloomberry.com/blog/i-analyzed-1000-forward-deployed-engineer-jobs-what-i-learned/)
- [U.S. Bureau of Labor Statistics: Employer Costs for Employee Compensation, September 2026](https://www.bls.gov/news.release/ecec.nr0.htm)
- [Alves, Politowski and Montandon: Legacy System Modernization with Coding Agents (preprint)](https://arxiv.org/html/2608.28972)
- [Evanto: 52,000 lines of legacy code migrated to .NET 10](https://evanto.de/en/blog/case-study-52000-lines-of-legacy-code-migrated-to-net-10-with-claude-code-in-half-a-day)
- [Bun: the rewrite from Zig to Rust](https://bun.com/blog/bun-in-rust)
- [U.S. Copyright Office: Copyright Law, Chapter 2](https://copyright.gov/title17/92chap2.html)
- [U.S. Copyright Office: Circular 30, Works Made for Hire](https://www.copyright.gov/circs/circ30.pdf)
