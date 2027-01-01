---
title: "Coding Got Cheap. What Are You Paying the Engineer For?"
seoTitle: "AI Made Coding Cheap. What Are You Paying the Engineer For?"
description: "AI agents shipped six releases of my .NET library in two months and found an eight-year-old fault. See what you still pay a forward deployed engineer for."
slug: "ai-made-coding-cheap"
datePublished: "2027-01-01"
tags: ["forward-deployed engineer","agentic ai development","agent-kit","software engineering","consulting services","dotnet"]
cover: "/images/ai-made-coding-cheap-cover.webp"
coverAlt: "Coding got cheap. What are you paying the engineer for? A line of code circled in chalk, above a bill: making the chalk mark, $1; knowing where to make it, $9,999."
relatedServices: ["/forward-deployed-engineer","/agent-kit"]
---

> **In one paragraph:** AI has made coding cheap. What you still pay an engineer for is **knowing what the code cannot tell you**: who depends on it, what a mistake would cost and who answers for it. My own project shows both sides. My open-source scheduler for .NET went 27 months without a release. Then I installed [agent-kit](/why-i-built-agent-kit), and it had **six releases in two months, for about two hours of my own time**. The AI agents even raised, found and fixed a fault that had shipped in 23 releases. Here is what that means if you are thinking of hiring a [forward deployed engineer](https://kingdavidconsulting.com/forward-deployed-engineer) (FDE).

---

## 1\. The five-minute repair

Henry Ford's line has stopped, and nobody can fix it. He calls in a technician, who looks around, tinkers for five minutes and starts it again. Then the bill arrives, and it is huge. Ford asks what he is paying for. The technician itemizes it: a little for the tinkering, and the rest for knowing where to tinker.

That is how I like to tell it. The best-known version comes from a [reader's letter printed in LIFE magazine in 1965](https://www.smithsonianmag.com/history/charles-proteus-steinmetz-the-wizard-of-schenectady-51912022/). In that one, the expert is the electrical engineer Charles Steinmetz, the machine is a generator at Ford's River Rouge plant, and the repair starts with a chalk mark. The bill is $10,000: **$1 for making the mark and $9,999 for knowing where to make it.**

It is a story, not a documented event. [Quote Investigator](https://quoteinvestigator.com/2017/03/06/tap/) traced the same joke, with a hammer instead of chalk, to an English newspaper in 1907, and suspects that almost all the versions are fiction. It has lasted for more than a century because it gets one thing right: **the work and the knowledge are two different things on the bill.**

In software, they used to be hard to tell apart. Writing the code took so long that the knowledge came along with the hours. AI agents have now split the bill in two, and I can show you the split on a project of my own.

---

## 2\. The project I could not keep up with

[CronScheduler.AspNetCore](https://github.com/kdcllc/CronScheduler.AspNetCore) is a free .NET library that runs jobs on a schedule, such as a report every night or a cleanup every hour. I published it in August 2018, and wrote [an earlier article on using it](/simplifying-task-scheduling-in-net-core-with-cronscheduleraspnetcore-and-generative-ai) in 2024. Its main package has been downloaded [almost a million times](https://www.nuget.org/packages/CronScheduler.AspNetCore).

It had eleven releases in 2019. Then I fell behind: one release in 2022, one in July 2024, and after that nothing for 27 months.

The code was not what was missing. Three contributions were waiting for me, the oldest written in November 2022. One of them, by a contributor called L437, had already moved the library to .NET 10. The work was done, and it was free. **What it needed was somebody to check it, decide and release it.**

On November 2, 2026, I installed agent-kit, the open-source system I built so that one AI agent writes the code and a different one checks it. Version 4.0.0 was on nuget.org about six hours later, with those three contributions in it. Five more releases followed on December 30 and 31, all within about 26 hours.

![Two bar charts by year from 2018 to 2026. Releases on nuget.org: 5, 11, 4, 0, 1, 0, 1, 0, then 6 in 2026 after agent-kit. Pull requests that reached the main branch: 1, 7, 4, 0, 2, 0, 1, 0, then 9 in 2026, three of them from other contributors.](/images/cronscheduler-releases-and-pull-requests-by-year.webp)

Figure 1. The project's whole history by year. agent-kit was installed on November 2, 2026.

|  | Before agent-kit | With agent-kit |
| --- | --- | --- |
| **Period** | August 2018 to July 2024 | November 2 to December 31, 2026 |
| **Releases** | 22 | 6 |
| **Pull requests that reached the main branch** | 15 | 9, three of them from contributors |
| **Days on which I committed code** | 27 | 4 |
| **Lines in the library, at the end** | 1,279 | 9,883 |
| **Lines of tests, at the end** | 923 | 11,985 |

**My own part took about two hours in total, across all six releases.** That is my estimate of my time, not of how long the agents ran. I also estimate that the same work on an enterprise AI account would cost a business about **$500**. It is an estimate, not a bill I received. For comparison, the published examples in [my last article](/how-to-hire-a-forward-deployed-engineer) put the AI cost of a 50,000-line upgrade between $70 and $15,400, and that is a different kind of job.

![Bar chart of lines in the library and its tests at five releases. Version 3.2.0 in July 2024 had 1,279 lines of library and 923 of tests. After agent-kit both grow with each release, reaching 9,883 and 11,985 in version 5.2.0 on December 31, 2026.](/images/cronscheduler-library-and-tests-growth.webp)

Figure 2. Lines in the library and its tests at five of the releases.

---

## 3\. What those numbers do not prove

If I stopped there, I would be selling you lines of code, and lines are exactly what just got cheap. So here is the rest.

**Most of the new lines are not the product.** Of about 67,500 lines added, 61% are agent-kit itself: its instructions, scripts and notes. The library is 14%. There are more new lines of tests than of library.

![Bar chart of lines added from November 2 to December 31, 2026. agent-kit and its skills, notes and prompts 41,408. Tests 11,457. The library itself 9,153. Documentation 3,739. Samples and build files 1,710.](/images/cronscheduler-where-the-new-lines-went.webp)

Figure 3. Where the new lines went. A raw line count would have made the result look about seven times bigger than it is.

**Releasing is not the same as being used.** On January 1, 2027, each of the five newest versions had been downloaded fewer than 130 times. Nearly all the downloads are still of older ones.

**It is one project, and it is mine.** There was no customer data to protect and no approval to wait for.

Research on a much larger scale points the same way. Researchers from Wharton and MIT [followed more than 100,000 developers](https://knowledge.wharton.upenn.edu/article/ai-is-producing-more-software-why-isnt-it-being-used/) on GitHub. The newest AI agents raised coding activity by 180%, but releases by only 30%. The authors say the limit is moving from writing code to reviewing and integrating it.

---

## 4\. The one line that mattered

The most important fix in those two months traces back to a single line. It had been in the scheduler since the first commit, on August 9, 2018. Simplified, it looked like this:

```csharp
await taskFactory.StartNew(async () => await job.ExecuteAsync(token));
```

It looks right. It even says `await`. But in .NET this waits only until the job has **started**, not until it has **finished**. Microsoft has [explained the trap](https://devblogs.microsoft.com/dotnet/task-run-vs-task-factory-startnew/) in detail.

So when a job ran longer than its schedule, the scheduler could start a second copy on top of the first. Now imagine that the job sends invoices.

That line went out in **23 releases over eight years**. On November 2, the agents added 33 tests and raised the share of the library covered by tests from 74% to 99%. All the tests passed, and the line was still there. **Coverage tells you that the code ran. It does not tell you that the code is right.**

![Timeline from August 9, 2018, when the line was in the first commit, to December 30, 2026, when version 5.0.0 removed it. Marks show 23 releases in between. On November 2, 2026, tests covered 99% of the library and the line was still there.](/images/cronscheduler-one-line-in-23-releases.webp)

Figure 4. Every release that carried the line, until version 5.0.0 removed it.

**I was not the one who caught it.** On December 29, work on the next version began with agent-kit's research step, which comes before any planning. The agents raised the question of whether the scheduler runs its jobs correctly at all. They came back with nine defects that could be reproduced. First on the list were jobs that overlap themselves, because of this line. The agents wrote the fix too, and version 5.0.0 was out the next day.

Agents had worked on the same code in November, and the line stayed in. The clearest difference in the records is the job. In November it was an upgrade and better tests. In December it began with research into what should change.

That changes the Ford story. The technician now has a helper who can sometimes find the spot as well. **So part of the $9,999 is getting cheaper too**, and I would rather tell you that than have you find out later.

---

## 5\. If agents can find the spot, what is the engineer for?

That is Ford's question again, and it is a fair one. The project's records point to three answers.

### Setting up the work so that mistakes get caught

The agents did well here, but each time something had to be in place first:

| What the agents did | What made it possible |
| --- | --- |
| Found a fault that had been there since 2018 | A research step that comes before any planning |
| Caught new tests that passed even without the fix | A second agent that checks the work and does not take the first one's word for it |
| Caught a schedule change that would have silently moved a job to another time zone | A check from the user's side, after every test had passed |

None of that comes with an AI subscription. I built agent-kit after [one agent, working alone, wrote a feature that recognized its own tests](/why-i-built-agent-kit). The experience went into how the work is organized, not into typing the code.

### Finding out what is not in the code

The agents' own research ended with questions they could not answer. One of them was whether anyone relies on the way jobs overlap today. **The code cannot say, because the answer is not in the code.**

In an open-source library, I cannot ask every user. So 5.0.0 stopped overlapping runs by default, kept the old behavior as a setting and came with a migration guide. In your business those people have names, and an FDE can go and ask them.

### Answering for the result

A release goes out under somebody's name, and this one went out under mine. In your business, somebody has to say yes to the change, know how to undo it and pick up the phone if it goes wrong. An agent cannot do that for you.

### "But it took you two hours"

It did, and it was the easy case: a library I wrote myself, with nobody's approval to wait for. In your systems, much of what matters is in undocumented steps and in people's heads. As I wrote in [the 90-day plan](/how-to-hire-a-forward-deployed-engineer), getting access and assessing the current environment is half the battle.

The 1965 letter says the same, in a part that usually gets left out. Before he made his mark, Steinmetz listened to the generator for **two days and two nights**.

---

## 6\. What to ask before you pay

If code is close to a commodity, do not choose an engineer by how much of it they write. Ask them:

1. **What will you ask our people that the code cannot tell you?** A good answer names a risk to your business, not a technology.
2. **What would you leave alone?** Cheap code makes it tempting to rewrite everything.
3. **How will we know it is wrong?** "The tests pass" is not enough. Ask who tried to make them fail.
4. **What will our own people know when you leave?** The code will be easy to replace. The knowledge should stay with you.

---

## The bottom line

AI agents have made the $1 part of the bill cheaper still, and they are starting on the rest. That is good news for you, because less of your budget has to go into producing code.

**Knowing where to tinker now means knowing the business around the code:** what it must never get wrong, who depends on it and who decides.

**Something in your systems needs a chalk mark?** King David Consulting LLC brings more than 25 years of building and running production software, with AI agents to speed up the delivery. You can stop after any step:

1. [**Diagnostic Sprint**](https://kingdavidconsulting.com/pricing)**:** two weeks, from $4,500. We find where to look, and you get a scoped, priced next step.
2. [**Production Pilot**](https://kingdavidconsulting.com/pricing)**:** four to six weeks, from $15,000. One workflow goes live, with a clear decision to go on or stop.
3. [**Embedded Engineer**](https://kingdavidconsulting.com/pricing)**:** two days a week, from $12,000 a month, for at least three months.

[Tell us what is stuck](https://kingdavidconsulting.com/contact?utm_source=blog&utm_medium=referral&utm_campaign=ai-made-coding-cheap), and we will reply within one business day.

*agent-kit is free and open source. Read* [*why I built it*](/why-i-built-agent-kit) *or* [*how it built a whole app*](/how-agent-kit-built-shir)*.*

---

## How I counted

- **Releases** are the stable versions of CronScheduler.AspNetCore listed on nuget.org on January 1, 2027.
- **Pull requests** are those whose commits are in the main branch. The three contributions from 2022, 2025 and 2026 came in together through the 4.0.0 pull request. Thanks to L437 and James Thompson for theirs. The third came from an automated service.
- **Lines** include blank lines and comments. Sample apps, copied web files such as jQuery, and agent-kit's own files are left out, except in Figure 3, which shows agent-kit separately.
- **Commit dates are not hours worked.** Recent pull requests were mostly squashed into one commit each, so I did not compare commit counts.

## Sources

- [Smithsonian Magazine: Charles Proteus Steinmetz, the Wizard of Schenectady](https://www.smithsonianmag.com/history/charles-proteus-steinmetz-the-wizard-of-schenectady-51912022/)
- [Quote Investigator: Knowing Where To Tap](https://quoteinvestigator.com/2017/03/06/tap/)
- [Knowledge at Wharton: AI Is Producing More Software. Why Isn't It Being Used?](https://knowledge.wharton.upenn.edu/article/ai-is-producing-more-software-why-isnt-it-being-used/)
- [Microsoft .NET Blog: Task.Run vs Task.Factory.StartNew](https://devblogs.microsoft.com/dotnet/task-run-vs-task-factory-startnew/)
- [CronScheduler.AspNetCore on GitHub](https://github.com/kdcllc/CronScheduler.AspNetCore), with its [changelog](https://github.com/kdcllc/CronScheduler.AspNetCore/blob/master/CHANGELOG.md)
- [CronScheduler.AspNetCore on nuget.org](https://www.nuget.org/packages/CronScheduler.AspNetCore)
