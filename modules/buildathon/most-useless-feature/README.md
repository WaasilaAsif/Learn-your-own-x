# Buildathon: The Most Useless Feature

> A Learn Your Own X buildathon. Build something that works flawlessly and is
> **completely, gloriously pointless.** If it's useful, it's disqualified.

**You'll build:** a feature that does *something*, does it reliably, and accomplishes absolutely *nothing* of value
**You'll understand:** what "value" in software actually means — by building the purest possible absence of it, and defending why it's useless
**Format:** solo or teams of up to 3 · one evening of building · demo + vote at the end
**Submission:** a pull request adding your project folder (see [How to submit](#how-to-submit))

---

## The one rule that matters

**If it fixes a problem, it is not submittable.**

Your feature must not solve anything. It cannot save time, inform, organize, communicate, automate, or produce anything a person would actually want. The test: *remove it, and nothing of value is lost.* If you can finish the sentence "this is handy because…", you've failed — go make it more pointless.

It must still **work**, though. A useless feature is reliably, confidently useless. It runs every time and does its nothing on command. Broken is not the same as useless.

### What scores

| Criterion | What judges look for |
|-----------|----------------------|
| **Genuinely useless** | Passes the "remove it, nothing is lost" test. No sneaky utility. |
| **It works** | It performs its pointless act reliably and on purpose. |
| **Commitment to the bit** | Polished, confident, straight-faced. The more serious the packaging, the funnier the void inside. |
| **The defense** | You can argue, convincingly, that it solves no problem. (This is checkpoint 4 in the example.) |

### Where's the line? (useless vs useful)

- A button that counts how many times you clicked it → **useless.** ✅
- A button that counts your water intake for the day → useful (health tracking). ❌
- A clock showing the time on Mars you'll never visit → **useless.** ✅
- A clock showing your next class → useful. ❌
- "But it's *entertaining*!" → mild amusement is an allowed *side effect* of the bit, but it can't be the point. A real game or meme generator people actually enjoy using has crossed into useful. Aim for pointless-that-happens-to-be-funny, not fun-that-happens-to-be-silly.

### Out of bounds

- Anything that secretly *is* useful (that's the whole disqualifier).
- Wasting shared resources for real (crypto mining, spamming an API, hammering someone's server). Useless, not harmful.
- Shock content. Keep it demo-able to the whole room.

## Need inspiration?

This is a celebrated art form: the [Useless Machine](https://en.wikipedia.org/wiki/Useless_machine) (a box whose only function is to switch itself off), [The Useless Web](https://theuselessweb.com/), Simone Giertz's [shitty robots](https://www.youtube.com/@simonegiertz), and a hundred "button that does nothing" projects. Every one *works*. None of them *help*.

A worked, runnable example lives in [`example/`](example/) — **The Useless Machine**: a switch that always turns itself back off, so you can never leave it on. Read its [README](example/README.md) for the exact format your entry can follow, including the "prove it's useless" step.

## How to submit

Submissions go through one pull request to this repo, following the shared steps in the [buildathon README](../#how-to-submit-your-project):

1. Build your pointless feature. A single self-contained `index.html` is perfect, but any runnable project is fine.
2. Fork the repo and add a folder: `modules/buildathon/submissions/<your-project-name>/`.
3. Put your project files there, plus a `README.md` with your members' name/email/CMS, the project name and a one-line description (include your one-line defense of its uselessness), how to run it, and a deployed link if you have one.
4. Open a pull request titled `<Project Name> – Useless`, editing only your own folder.

That PR *is* your entry. (For many of you it's also real practice of the module 00 fork → branch → PR workflow.)

---

## For facilitators

- **The judging gate is the uselessness rule, not polish.** Before the vote, ask each team "what problem does this solve?" If they can answer honestly, it's disqualified. The best entries make the room laugh at *how hard* it is to defend as useless.
- Timebox: ~90 min build, 30 sec/team demo, show-of-hands vote.
- Hand out `example/` at the start as the format reference; it opens offline, no install.
- Keep it harmless: useless must not mean resource-abusing or offensive. Shut those down early.
- Great closing discussion: now that they've built pure uselessness, ask what *does* make a feature valuable. The void teaches the shape of the thing.
