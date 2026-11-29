// Keep number spellings and diacritics in the lexical score. Accept alternate answer renderings separately.
export function words(text, lang) {
  return (
    text
      .normalize("NFKC")
      .toLocaleLowerCase(lang)
      .replace(/[’‘]/gu, "'")
      .match(/[\p{L}\p{M}\p{N}]+(?:'[\p{L}\p{M}\p{N}]+)*/gu) ?? []
  );
}

export function editDistance(reference, hypothesis) {
  let previous = Array.from({ length: hypothesis.length + 1 }, (_, i) => i);
  for (const [index, token] of reference.entries()) {
    const current = [index + 1];
    for (let j = 0; j < hypothesis.length; j++) {
      current.push(
        Math.min(previous[j + 1] + 1, current[j] + 1, previous[j] + Number(token !== hypothesis[j])),
      );
    }
    previous = current;
  }
  return previous[hypothesis.length];
}

// Preserve operators, signs, decimal separators and units when accepting a whole answer.
// Only normalize sentence-final punctuation and typography; further equivalences are item-specific.
function answerText(text, lang) {
  return text
    .normalize("NFKC")
    .toLocaleLowerCase(lang)
    .replace(/[‘’]/gu, "'")
    .replace(/−/gu, "-")
    .replace(/[.!?…]+$/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

export function scoreClip(clip, hypothesis) {
  const reference = words(clip.reference, clip.lang);
  const predicted = words(hypothesis, clip.lang);
  const answer = answerText(hypothesis.trim(), clip.lang);
  return {
    errors: editDistance(reference, predicted),
    wordCount: reference.length,
    match: [clip.reference, ...(clip.accept ?? [])].some((v) => answerText(v.trim(), clip.lang) === answer),
    falseAccept: clip.source === "silence" && hypothesis.trim().length > 0,
  };
}

export function aggregate(run, clips) {
  const decoded = new Map(run.results.map((r) => [r.clip, r]));
  let words = 0,
    edits = 0,
    matches = 0,
    spoken = 0,
    seconds = 0,
    audio = 0,
    controls = 0,
    falseAccepts = 0;
  for (const clip of clips) {
    const row = decoded.get(clip.id);
    if (!row) throw new Error("Missing recognition result for " + clip.id);
    const score = scoreClip(clip, row.transcript);
    seconds += row.seconds;
    audio += clip.seconds;
    if (clip.source === "silence") {
      controls++;
      falseAccepts += Number(score.falseAccept);
    } else {
      spoken++;
      words += score.wordCount;
      edits += score.errors;
      matches += Number(score.match);
    }
  }
  return {
    words,
    edits,
    matches,
    spoken,
    controls,
    falseAccepts,
    wer: words ? edits / words : null,
    match: spoken ? matches / spoken : null,
    rtf: audio ? seconds / audio : null,
  };
}
