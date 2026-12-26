# Bug fix 1: voice logging with mixed weights and reps

Fixed on Dec 26, 2026.

## What went wrong

This was said out loud:

> I did 4 sets of bench press, 1st set with 10 kgs, 2nd set with 12 kgs, 3rd set with 15 kgs and 4th set with 15 kgs, and 6 reps in each set.

The app showed the wrong sets. We replayed it 8 times and got 8 wrong results. Simple sentences like "bench 60 kilo, 3 set 8 reps" were fine.

## Why

1. **The model mixed up reps and weight.** Reps were said once, at the end, so it sometimes used 10 kg as 10 reps.
2. **Our own check deleted correct sets.** "6" was said once but used in four sets, so three of them looked like repeats.
3. **"1st" and "2nd" were read as amounts.** That caused a false "you also said 1 and 2" warning.
4. **The careful second look wasn't careful.** Sarvam 105B doesn't reason when it is held to a strict output format. The second look was just another quick guess.

## The fix

| Step | What happens now |
|---|---|
| 1. Hear | Saaras turns the recording into text, and your words appear on screen. |
| 2. Sort | Code decides if the sentence is simple or mixed. |
| 3a. Simple | Sarvam 105B gives a quick answer in the strict format, as before. |
| 3b. Mixed | Sarvam 105B reasons first, then writes one row per set. We also give it the list of numbers that were said. |
| 4. Check | Code checks both ways: no number that wasn't said, and no number left out. It also checks the number of sets. |
| 5. Confirm | You check the sets and save. If anything is unsure, the app says so. |

Problems we found while testing, also fixed:

- **The model sometimes got stuck** re-reading the sentence until it ran out of room. The list of numbers mostly stops this. If an answer takes over 5 seconds, a second try starts and the first good answer wins.
- **When Sarvam was busy, we made it worse** by giving up at once and then sending more calls. Now the app waits as long as Sarvam asks, up to 12 seconds, and sends no extra calls.
- **Sentences with only number words** ("ten kilograms", "six reps") were skipping the check. They are checked now.

## While you wait

- Your own words show first, usually in under a second.
- Then a message changes every 2 seconds: "Matching weights to sets…", "Counting your reps…", "Double-checking the numbers…", "Still on it. Mixed sets take a little longer."
- If working out the sets fails, your words stay in the text box. Tap Read to try again, with no need to record again.

## Results

| Check | Before | After |
|---|---|---|
| The sentence above | 0 of 8 right | 5 of 5 right |
| "First two sets 10 reps, last two 8" | Not measured | 5 of 5 right |
| 35 real phrases, run twice (19 English, 11 Hinglish, 3 Hindi, 2 with nothing to log) | Not measured | 34 of 35, then 35 of 35 |
| Wrong sets shown with no warning, in those 70 tries | Not measured | None |
| Unit tests | 60 passed | 75 passed |
| Browser checks | 39 passed | 50 passed |
| Real recordings through the app, using a computer voice | No mixed sets tested | 4 of 4 right |

The one miss was "Rose, 45 Kilos, 10, 10 And9", where speech to text had misheard "rows". The app said it wasn't sure about "Rose" and logged nothing.

Time to work out the sets, after your words appear:

| Sentence | Typical | Slowest in the final runs |
|---|---|---|
| Simple | 0.2 s | 0.4 s |
| Mixed | 2.3 s | 8.8 s |

## Still not perfect

- About 1 mixed sentence in 8 takes more than 5 seconds.
- The model's answers vary, so a rare miss is still possible. That's why you always confirm before saving.
- The checks compare numbers. If the model gave the right numbers to the wrong sets, the checks might not notice. We didn't see this in the final runs.
- Sarvam allows 60 of these calls a minute on our plan, shared by everyone using the app. If many people log at once, some will wait or have to tap Read again.
- Not tested yet: a noisy gym, a real phone, or many different voices.

## Where the code is

- `lib/voice/numbers.ts`: finds the numbers, sorts simple from mixed, checks the answer
- `lib/voice/parse-log.ts`: the prompts and the two paths
- `lib/voice/entries.ts`: turns answers into sets
- `lib/retry.ts`: the second try, and waiting when Sarvam is busy
- `lib/sarvam.ts`: the reasoning option
- `app/today/voice.tsx`, `components/working.tsx`, `lib/voice/progress.ts`: your words and the changing messages
- `tests/voice.test.ts`, `scripts/eval-voice.ts`: the tests
