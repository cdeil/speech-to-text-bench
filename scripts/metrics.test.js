import { describe, expect, test } from "bun:test";
import { aggregate, editDistance, scoreClip, words } from "../site/metrics.js";

const clip = {
  id: "sum",
  lang: "en",
  source: "synthetic",
  reference: "Minus two.",
  accept: ["-2"],
  seconds: 2,
};
const silence = { id: "empty", lang: "en", source: "silence", reference: "", seconds: 1 };

describe("speech recognition scores", () => {
  test("counts edits, preserves accents and tokenizes apostrophes", () => {
    expect(editDistance(["one", "two"], ["one", "new", "three"])).toBe(2);
    expect(words("L’école, ÉLÈVE!", "fr")).toEqual(["l'école", "élève"]);
  });
  test("numeric alternatives count only for the whole-answer score", () => {
    expect(scoreClip(clip, "-2")).toMatchObject({ errors: 2, match: true });
    expect(scoreClip(clip, "2").match).toBe(false);
    expect(scoreClip(clip, "+2").match).toBe(false);
    expect(scoreClip(clip, "minus two!").match).toBe(true);
  });
  test("separates false accepts on silence from speech WER", () => {
    const run = {
      results: [
        { clip: "sum", transcript: "two", seconds: 0.4 },
        { clip: "empty", transcript: "Music", seconds: 0.2 },
      ],
    };
    const m = aggregate(run, [clip, silence]);
    expect(m).toMatchObject({
      words: 2,
      edits: 1,
      spoken: 1,
      controls: 1,
      falseAccepts: 1,
      wer: 0.5,
      match: 0,
    });
    expect(m.rtf).toBeCloseTo(0.2);
    expect(aggregate(run, [silence]).wer).toBeNull();
    expect(() => aggregate({ results: [] }, [clip])).toThrow();
  });
});
