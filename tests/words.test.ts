import { describe, expect, it } from "vitest";
import { NO_ANSWERS, type Answers } from "@/lib/coach/answers";
import { checkAnswers } from "@/lib/coach/words";

const read = (over: Partial<Answers> = {}): Answers => ({ ...NO_ANSWERS, ...over });

describe("checking spoken answers", () => {
  it("ticks the red flag itself when the model misses it", () => {
    for (const text of [
      "I had chest pain in the last set", "there was some tightness in my chest", "seene mein dard ho raha tha", "सीने में दर्द हुआ", "छाती में दर्द था",
      "felt dizzy after squats", "I almost fainted", "chakkar aa raha tha", "चक्कर आ रहे थे",
      "I had trouble breathing", "couldn't breathe properly", "saans lene mein takleef hui", "साँस लेने में दिक्कत थी", "सांस नहीं आ रही थी",
    ]) expect(checkAnswers(text, read()).answers.redFlag, text).toBe(true);
  });
  it("asks when a red flag is mentioned but denied", () => {
    for (const text of ["no chest pain today", "chakkar nahi aaya", "I didn't feel dizzy"]) {
      const { answers, check } = checkAnswers(text, read());
      expect(answers.redFlag, text).toBe(false);
      expect(check.join(), text).toMatch(/chest pain, dizziness or your breathing/);
    }
  });
  it("doesn't raise a red flag for ordinary words", () => {
    for (const text of ["chest day was great", "bench press heavy tha", "seated rows were easy", "last set was hard"])
      expect(checkAnswers(text, read()), text).toEqual({ answers: NO_ANSWERS, check: [] });
  });
  it("asks about a body part the model left out", () => {
    for (const [text, name] of [["ghutne mein dard hai", "knee"], ["कंधे में दर्द", "shoulder"], ["my lower back hurts", "lower back"], ["kalai mein moch aa gayi", "wrist"], ["टखने में दर्द", "ankle"], ["gardan akad gayi", "neck"], ["कोहनी में दर्द", "elbow"], ["kulhe mein dard", "hip"]])
      expect(checkAnswers(text, read()).check.join(), text).toContain(`You mentioned your ${name}`);
  });
  it("questions a pick that wasn't said, or was called fine", () => {
    expect(checkAnswers("elbow mein dard", read({ sore: ["knee"] })).check.join(" ")).toMatch(/mentioned your elbow.*picked knee/);
    expect(checkAnswers("knee theek hai", read({ sore: ["knee"] })).check.join()).toMatch(/We picked knee/);
    expect(checkAnswers("घुटना ठीक है", read({ sore: ["knee"] })).check.join()).toMatch(/We picked knee/);
    expect(checkAnswers("knee mein dard hai", read({ sore: ["knee"] })).check).toEqual([]);
  });
  it("asks where, when something hurts but nothing was picked", () => {
    expect(checkAnswers("kuch dard hai", read()).check.join()).toMatch(/something hurting/);
    expect(checkAnswers("about right, nothing hurt", read()).check).toEqual([]);
  });
  it("still finds red flags and body parts without the model", () => {
    const { answers, check } = checkAnswers("chakkar aaya aur knee mein dard", null);
    expect(answers).toEqual(read({ redFlag: true }));
    expect(check.join(" ")).toMatch(/couldn't work out the answers.*your knee/);
  });
});
