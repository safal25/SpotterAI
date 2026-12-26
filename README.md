# Spotter

A gym coach you can talk to. Spotter builds a weekly workout plan and a diet plan from published guidelines, logs your sets when you say them in Hindi, English or both, and tells you what to lift next time.

Built for the Hit the Gym track of the Sarvam Year-End Hackathon 2026.

## What makes it different

- **Every number has a source.** Tap "Why?" on any exercise or meal to see the rule behind it, with the page number. Rules we made up ourselves are labelled as ours.
- **What you log changes your next session.** Fixed, tested rules set your next weight and reps. The model never guesses them.
- **It works around injuries.** Exercises that load a sore area are left out, and the coach can't add them back.
- **Allergies are checked by code, never by the model.** Every dish lists its ingredients. Telling the coach about an allergy removes that food from the whole week before the model replies.
- **It works without the model.** If Sarvam is unreachable, plans still get built and tap logging still works.

## How it uses Sarvam

| Product | Used for |
|---|---|
| Sarvam 105B (`sarvam-105b`) | Picking exercises and dishes, changing both plans in chat through tools, turning speech into sets |
| Saaras v4 (`saaras:v4`) | Speech to text in mixed Hindi and English |
| Bulbul v4 Flash (`bulbul:v4-flash`) | Speaking the confirmation after a voice log |

All calls are in [`lib/sarvam.ts`](lib/sarvam.ts).

## How a plan is made

1. Code sets the week: which days, which movements, how many sets, reps and how much rest.
2. Code shortlists safe exercises for each movement, based on equipment, experience and injuries.
3. Sarvam 105B picks from each shortlist. The reasons shown are written by code, so they are always true of that exercise.
4. Code checks the finished plan. Anything that breaks a rule is replaced.

## How a diet plan is made

1. Code reads the daily grams of each food group from India's national guideline, by sex, body weight and activity.
2. Code shortlists dishes that fit the person's diet, allergies, avoided foods and food style.
3. Sarvam 105B picks from each shortlist, so meals go together.
4. Code sets every portion, so each day adds up exactly, and checks the finished week.

It's for healthy adults. People who are pregnant or have a condition such as diabetes are pointed to a doctor, and that answer isn't saved.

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
npm run eval:chat    # real Sarvam calls: five requests to the workout coach, checks what changed
npm run eval:diet    # real Sarvam calls: eight people and nine requests to the diet coach
```

## Sources

- [ACSM Position Stand on resistance training, 2026](https://doi.org/10.1249/MSS.0000000000003897), paraphrased with page numbers
- [ICMR-NIN, Dietary Guidelines for Indians, 2024](https://nin.res.in/dietaryguidelines/pdfjs/locale/DGI_2024.pdf), National Institute of Nutrition, Hyderabad. A few figures and facts in our own words, with page numbers. The book itself isn't in this repo.
- [WHO physical activity recommendations](https://www.who.int/initiatives/behealthy/physical-activity)
- [2024 Adult Compendium of Physical Activities](https://pacompendium.com), for calorie estimates
- [free-exercise-db](https://github.com/yuhonas/free-exercise-db), for exercise steps. Photos load from that project and may have their own licence.

Spotter is for healthy adults and doesn't give medical advice.
