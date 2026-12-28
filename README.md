# SpotterAI

A gym coach you can talk to. SpotterAI builds a weekly workout plan and a diet plan from published guidelines, logs your sets when you say them in Hindi, English or both, and tells you what to lift next time.

Built for the Hit the Gym track of the Sarvam Year-End Hackathon 2026.

## What makes it different

- **Every number has a source.** Tap "Why?" on any exercise or meal to see the rule behind it, with the page number. Rules we made up ourselves are labelled as ours.
- **What you log changes your next session.** Fixed, tested rules set your next weight and reps. The model never guesses them.
- **It thinks about your plan after every workout.** Two quick answers, tapped or spoken, plus your logs. If a lift is stuck, an exercise keeps being skipped or a joint hurts, it suggests a change, and you accept or keep your plan.
- **It works around injuries.** Exercises that load a sore area are left out, and the coach can't add them back.
- **Allergies are checked by code, never by the model.** Every dish lists its ingredients. Telling the coach about an allergy removes that food from the whole week before the model replies.
- **It works without the model.** If Sarvam is unreachable, plans still get built and tap logging still works.

## How it uses Sarvam

| Product | Used for |
|---|---|
| Sarvam 105B (`sarvam-105b`) | Picking exercises and dishes, changing both plans in chat through tools, turning speech into sets, reading how a workout felt, choosing between plan changes after a workout |
| Saaras v4 (`saaras:v4`) | Speech to text in mixed Hindi and English |
| Bulbul v4 Flash (`bulbul:v4-flash`) | Speaking the confirmation after a voice log |

All calls are in [`lib/sarvam.ts`](lib/sarvam.ts).

## How a plan is made

1. Code sets the week: which days, which movements, how many sets, reps and how much rest.
2. Code shortlists safe exercises for each movement, based on equipment, experience and injuries.
3. Sarvam 105B picks from each shortlist. The reasons shown are written by code, so they are always true of that exercise.
4. Code checks the finished plan. Anything that breaks a rule is replaced.

## How the after-workout review works

1. People say or tap how hard it was and whether anything hurt. They check what was heard before it's used. Only the answers are saved, never their words or the recording.
2. Code compares the workout with earlier ones and lists the safe options, such as another exercise or one set fewer. Most workouts need no change.
3. Sarvam 105B picks the option that suits the person. Code writes the reasons.
4. If a joint hurts, code works around it for the whole week. Chest pain, dizziness or trouble breathing gets a message to stop and get medical help, and the plan stays the same.

## How a diet plan is made

1. Code works out the calories to aim for: the Mifflin-St Jeor formula for calories at rest, times an activity level, then a little less to lose fat or a little more to build muscle. Protein is set by body weight.
2. Code shortlists dishes that fit the person's diet, allergies, avoided foods and food style. The Modern style has whole meals such as burrito bowls, wraps and overnight oats, mixed with some Indian ones.
3. Sarvam 105B picks from each shortlist, so meals go together.
4. Code starts from the amounts in India's national guideline, then adjusts portions until each day meets its calories and protein. Vegetables and fruit never go below the guideline. It then checks the finished week.
5. Calories, protein, carbs and fat are shown for every day and meal, worked out from USDA data. Whey is only added for people who ask for it.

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
npm run eval:review  # real Sarvam calls: 15 spoken answers and six reviews, no pain may be misread unflagged
npm run eval:diet    # real Sarvam calls: 11 people and 13 requests to the diet coach
```

## Sources

- [ACSM Position Stand on resistance training, 2026](https://doi.org/10.1249/MSS.0000000000003897), paraphrased with page numbers
- [ICMR-NIN, Dietary Guidelines for Indians, 2024](https://nin.res.in/dietaryguidelines/pdfjs/locale/DGI_2024.pdf), National Institute of Nutrition, Hyderabad. A few figures and facts in our own words, with page numbers. The book itself isn't in this repo.
- [ISSN position stand on protein and exercise, 2017](https://doi.org/10.1186/s12970-017-0177-8) and [on diets and body composition, 2017](https://doi.org/10.1186/s12970-017-0174-y), both CC BY 4.0
- [Nutrition and Athletic Performance, 2016](https://www.dietitians.ca/DietitiansOfCanada/media/Documents/Resources/noap-position-paper.pdf?ext=.pdf), Dietitians of Canada, Academy of Nutrition and Dietetics and ACSM, paraphrased with page numbers
- [Mifflin and others, 1990](https://doi.org/10.1093/ajcn/51.2.241), for calories burned at rest
- [FAO, WHO and UNU, Human energy requirements, 2001](https://www.fao.org/4/y5686e/y5686e07.htm), for activity levels
- U.S. Department of Agriculture, Agricultural Research Service. [FoodData Central](https://fdc.nal.usda.gov), SR Legacy, 2018. Public domain. A few Indian foods use the closest match, marked in `data/nutrients.ts`.
- [WHO physical activity recommendations](https://www.who.int/initiatives/behealthy/physical-activity)
- [2024 Adult Compendium of Physical Activities](https://pacompendium.com), for calorie estimates
- [free-exercise-db](https://github.com/yuhonas/free-exercise-db), for exercise steps. Photos load from that project and may have their own licence.

SpotterAI is for healthy adults and doesn't give medical advice.
