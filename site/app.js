import { axes, compareModels, desktopPicks, setupRoutes } from "./dashboard.js";
import { compactDemo } from "./compact.js";
import { aggregate, scoreClip } from "./metrics.js";

const $ = (id) => document.getElementById(id);
const languages = {
  en: "English",
  de: "German",
  fr: "French",
  es: "Spanish",
  und: "Language-neutral",
};
const cases = { basics: "Basics", education: "Education", game: "Game", control: "Control" };
const pct = (value) => (value == null ? "—" : (100 * value).toFixed(1) + "%");
const fixed = (num, decimals) => (num == null ? "—" : num.toFixed(decimals));
function options(select, entries, preferred) {
  select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
  if (entries.some(([value]) => value === preferred)) select.value = preferred;
}
function node(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}
async function json(name) {
  const response = await fetch("./data/" + name + ".json");
  if (!response.ok) throw new Error("Could not load " + name);
  return response.json();
}
async function start() {
  setupRoutes();
  const [corpus, runs, platformRuns] = await Promise.all(["corpus", "runs", "platform-runs"].map(json));
  const metrics = [
    ...axes,
    { key: "load", label: "Load time", unit: " s", digits: 2 },
    { key: "silence", label: "Speech on silence", unit: "%", digits: 0 },
  ];
  options(
    $("measure"),
    metrics.map((m) => [m.key, m.label]),
    "wer",
  );
  options(
    $("highlight"),
    runs.map((r) => [r.id, r.name]),
    "whisper-turbo",
  );
  const languageList = Object.entries(languages).filter(([code]) => corpus.some((c) => c.lang === code));
  options($("lang"), languageList, "en");
  options($("score-lang"), [["all", "All languages"], ...languageList], "all");
  options($("score-case"), [["all", "All use cases"], ...Object.entries(cases)], "all");
  function compare() {
    const selected = corpus.filter(
      (c) =>
        ($("score-lang").value === "all" || c.lang === $("score-lang").value) &&
        ($("score-case").value === "all" || c.category === $("score-case").value),
    );
    const scores = runs.map((run) => ({ run, m: aggregate(run, selected) }));
    const summary = scores[0].m;
    $("scope-count").textContent =
      summary.spoken +
      " spoken · " +
      summary.words +
      " reference words · " +
      summary.controls +
      " silence.";
    const rows = scores.map(({ run, m }) => ({
      id: run.id,
      name: run.name,
      wer: m.wer == null ? null : 100 * m.wer,
      exact: m.match == null ? null : 100 * m.match,
      rtf: m.rtf,
      ram: run.peakRssBytes == null ? null : run.peakRssBytes / 1e9,
      bytes: run.modelBytes == null ? null : run.modelBytes / 1e6,
      load: run.loadSeconds,
      silence: m.controls ? (100 * m.falseAccepts) / m.controls : null,
    }));
    const metric = metrics.find((m) => m.key === $("measure").value);
    const onSelect = (id) => {
      $("highlight").value = id;
      compare();
    };
    compareModels(rows, metric, $("highlight").value, onSelect);
    desktopPicks(rows, metric);
    $("platform-results").replaceChildren();
    for (const run of platformRuns) {
      const ids = new Set(run.results.map((r) => r.clip));
      const tested = selected.filter((c) => ids.has(c.id));
      const m = aggregate(run, tested);
      const route = $("wer-" + run.id);
      if (route) route.textContent = m.wer == null ? "" : pct(m.wer) + " WER · ";
      const row = node("tr", "");
      const title = node("th", run.name);
      title.scope = "row";
      row.append(title);
      for (const value of [
        tested.length,
        pct(m.wer),
        m.spoken ? m.matches + "/" + m.spoken : "—",
        fixed(m.rtf, 3),
        m.controls ? m.falseAccepts + "/" + m.controls : "—",
      ])
        row.append(node("td", value));
      $("platform-results").append(row);
    }
  }
  $("measure").onchange = compare;
  $("highlight").onchange = compare;
  $("score-lang").onchange = compare;
  $("score-case").onchange = compare;
  compare();
  const resetCompact = compactDemo(() => corpus.find((c) => c.id === $("clip").value));
  function showClip() {
    resetCompact();
    const clip = corpus.find((c) => c.id === $("clip").value);
    $("reference").textContent = clip.reference || "(silence)";
    $("reference").lang = clip.lang;
    $("clip-meta").textContent = [
      languages[clip.lang] ?? clip.lang,
      cases[clip.category] ?? clip.category,
      clip.source,
      clip.seconds.toFixed(2) + " s",
    ].join(" · ");
    $("clip-audio").src = clip.audio;
    $("context").textContent = clip.context ?? "";
    $("accepted").textContent = clip.accept?.length ? "Also accepted: " + clip.accept.join(" / ") : "";
    $("transcripts").replaceChildren();
    for (const run of [...runs, ...platformRuns]) {
      const r = run.results.find((row) => row.clip === clip.id);
      if (!r) continue;
      const score = scoreClip(clip, r.transcript);
      const item = node("div", "");
      item.className = "prediction";
      const top = node("div", "");
      const result = node("small", score.match ? "Match" : "Different");
      if (score.match) result.className = "pass";
      top.append(node("strong", run.name), result);
      const text = node("p", r.transcript || "(no words)");
      text.lang = clip.lang;
      item.append(top, text);
      $("transcripts").append(item);
    }
  }
  function chooseClip(id) {
    const clips = corpus.filter((c) => c.lang === $("lang").value && c.category === $("category").value);
    options(
      $("clip"),
      clips.map((c) => [c.id, c.reference || "(silence)"]),
      id,
    );
    showClip();
  }
  function chooseCategory(category, id) {
    const available = new Set(corpus.filter((c) => c.lang === $("lang").value).map((c) => c.category));
    options(
      $("category"),
      Object.entries(cases).filter(([key]) => available.has(key)),
      category,
    );
    chooseClip(id);
  }
  $("lang").onchange = () => chooseCategory("basics");
  $("category").onchange = () => chooseClip();
  $("clip").onchange = showClip;
  chooseCategory("basics");
}
start().catch((error) => {
  $("status").textContent = "Benchmark data could not load. " + error.message;
});
