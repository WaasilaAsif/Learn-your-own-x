# Buildathon: Most Useless &amp; Most Inconvenient

> Two for-the-bit challenges, one evening. Build something that **works perfectly**
> and is either gloriously **pointless** or exquisitely **painful to use** — then
> demo it and let the room vote.

These are *Learn Your Own X* buildathons: timed, playful, and secretly a real lesson.
By deliberately building the worst version of a feature, you learn what actually makes
software good. Pick one challenge (or enter both), build, and submit by pull request.

| Challenge | The dare | Details |
|-----------|----------|---------|
| **Most Inconvenient Feature** | A feature that does its job *correctly* but is miserable to use. The engineering is real; the UX is a crime. | [most-inconvenient-feature/](most-inconvenient-feature/) |
| **Most Useless Feature** | A feature that works flawlessly and accomplishes *nothing*. If it's useful, it's disqualified. | [most-useless-feature/](most-useless-feature/) |

Each challenge folder has the full rules, the judging criteria, and a worked, runnable
example (single-file HTML, opens offline) you can use as a template.

**The one rule both share:** it has to actually **work**. Broken isn't inconvenient and
broken isn't useless — it's just broken, and it won't score. Keep it a sandbox: nothing
that harms a real person, abuses shared resources, or isn't demo-able to the whole room.

---

## How to submit your project

Your submission is a pull request to this repository. If you've never opened a PR before,
this is also real practice of the module 00 fork → branch → PR workflow — and if you get
stuck at any step, just ask an organizer, we're happy to walk you through it.

1. **Fork the repo:** <https://github.com/WaasilaAsif/Learn-your-own-x>
2. **Create a folder** for your project:
   `modules/buildathon/submissions/<your-project-name>/`
3. **Add your project files** to that folder (a single self-contained `index.html` is
   perfect, but any runnable project is fine).
4. **Add a `README.md`** inside your folder with:
   - **Members:** name, email, and CMS ID of each team member
   - **Project name** and a short (one- or two-line) description
   - **Which challenge** it's for — Useless or Inconvenient
   - **How to run it**
   - **Deployed link** — only if you deployed it; otherwise skip this
5. **Open a pull request** titled: `<Project Name> – <Useless/Inconvenient>`
   > Example: `The Useless Machine – Useless`

**Please only add or edit files inside your own `submissions/<your-project-name>/` folder**
so the pull requests don't clash with each other.

**Deadline:** _&lt;day, date, time&gt;_ <!-- organizers: fill this in before sharing -->

That PR *is* your entry.

---

## For facilitators

- **Say the shared rule loudly and often: it must still work.** Entries drift toward
  "broken." Do a quick does-it-complete-the-task check before the vote.
- Timebox hard: ~90 min to build, 30 sec/team to demo, then a show-of-hands vote. The
  demos are the whole event — keep them moving.
- Hand out each challenge's `example/` at the start so nobody stalls on setup; both open
  offline with no install and double as the submission-format reference.
- Fill in the **deadline** above and confirm the fork URL before sharing this folder.
- Keep it kind and harmless. The target is *interfaces and value*, never people — shut
  down anything that crosses into real dark patterns, resource abuse, or shock content.
- Great closing beat: after a night of building the worst, ask the room what actually
  makes a feature good. The void teaches the shape of the thing.
