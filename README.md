# Spotter

A gym coach you can talk to. Spotter builds a weekly workout plan from published guidelines, logs your sets when you say them in Hindi, English or both, and tells you what to lift next time.

Built for the Hit the Gym track of the Sarvam Year-End Hackathon 2026.

## What makes it different

- **Every number has a source.** Tap "Why?" on any exercise to see the rule behind it, with the page number. Rules we made up ourselves are labelled as ours.
- **What you log changes your next session.** Fixed, tested rules set your next weight and reps. The model never guesses them.
- **It works around injuries.** Exercises that load a sore area are left out, and the coach can't add them back.
- **It works without the model.** If Sarvam is unreachable, plans still get built and tap logging still works.

## How it uses Sarvam

| Product | Used for |
|---|---|
| Sarvam 105B (`sarvam-105b`) | Picking exercises, changing the plan in chat through tools, turning speech into sets |
| Saaras v4 (`saaras:v4`) | Speech to text in mixed Hindi and English |
| Bulbul v4 Flash (`bulbul:v4-flash`) | Speaking the confirmation after a voice log |

All calls are in [`lib/sarvam.ts`](lib/sarvam.ts).

## How a plan is made

1. Code sets the week: which days, which movements, how many sets, reps and how much rest.
2. Code shortlists safe exercises for each movement, based on equipment, experience and injuries.
3. Sarvam 105B picks from each shortlist. The reasons shown are written by code, so they are always true of that exercise.
4. Code checks the finished plan. Anything that breaks a rule is replaced.

## Run it

You need Node 22 and Postgres.

```bash
npm install
cp .env.example .env.local    # then fill in the values
npm run db:migrate
npm run dev
```

## Check it

```bash
npm run check        # types, lint and unit tests, all at once
npm run eval:plans   # real Sarvam calls: six people, every plan must be valid
npm run eval:voice   # real Sarvam calls: 35 spoken phrases, no wrong set may go unflagged
npm run eval:chat    # real Sarvam calls: five requests to the coach, checks what changed
```

## Sources

- [ACSM Position Stand on resistance training, 2026](https://doi.org/10.1249/MSS.0000000000003897), paraphrased with page numbers
- [WHO physical activity recommendations](https://www.who.int/initiatives/behealthy/physical-activity)
- [2024 Adult Compendium of Physical Activities](https://pacompendium.com), for calorie estimates
- [free-exercise-db](https://github.com/yuhonas/free-exercise-db), for exercise steps. Photos load from that project and may have their own licence.

Spotter is for healthy adults and doesn't give medical advice.
