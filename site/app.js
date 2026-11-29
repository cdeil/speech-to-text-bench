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
const mem = (bytes) =>
  bytes == null ? "—" : (bytes / 1e6).toLocaleString("en", { maximumFractionDigits: 0 }) + " MB";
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
  const [corpus, runs, waves, platformRuns] = await Promise.all(
    ["corpus", "runs", "waveforms", "platform-runs"].map(json),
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
    $("scope").textContent =
      summary.spoken +
      " spoken recordings · " +
      summary.words +
      " reference words · " +
      summary.controls +
      " silence control" +
      (summary.controls === 1 ? "" : "s") +
      " · " +
      runs[0].hardware +
      ". This small fixture set has no recordings of children.";
    $("results").replaceChildren();
    const charts = [];
    const metric = $("metric").value;
    const format = {
      wer: pct,
      match: pct,
      rtf: (n) => fixed(n, 3) + "×",
      size: mem,
      rss: mem,
      load: (n) => fixed(n, 2) + " s",
    }[metric];
    for (const { run, m } of scores) {
      const tr = document.createElement("tr");
      const header = node("th", run.name);
      header.scope = "row";
      tr.append(header);
      for (const value of [
        pct(m.wer),
        m.spoken ? m.matches + "/" + m.spoken : "—",
        fixed(m.rtf, 3),
        mem(run.modelBytes),
        mem(run.peakRssBytes),
        m.controls ? m.falseAccepts + "/" + m.controls : "—",
      ])
        tr.append(node("td", value));
      $("results").append(tr);
      const value = {
        wer: m.wer,
        match: m.match,
        rtf: m.rtf,
        size: run.modelBytes,
        rss: run.peakRssBytes,
        load: run.loadSeconds,
      }[metric];
      charts.push({ value, name: run.name });
    }
    $("platform-results").replaceChildren();
    for (const run of platformRuns) {
      const ids = new Set(run.results.map((r) => r.clip));
      const tested = selected.filter((c) => ids.has(c.id));
      const m = aggregate(run, tested);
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
    charts.sort(
      (a, b) =>
        (a.value === null) - (b.value === null) || (metric === "match" ? -1 : 1) * (a.value - b.value),
    );
    const max = Math.max(0.000001, ...charts.map((r) => r.value ?? 0), metric === "match" ? 1 : 0);
    $("bars").replaceChildren();
    for (const { value, name } of charts) {
      const row = node("div", "");
      row.className = "bar";
      const label = node("div", "");
      label.append(node("span", name), node("strong", value == null ? "—" : format(value)));
      const track = node("div", "");
      track.className = "track";
      const fill = node("div", "");
      fill.className = "fill";
      fill.style.width = (100 * (value ?? 0)) / max + "%";
      track.append(fill);
      row.append(label, track);
      $("bars").append(row);
    }
    $("metric-note").textContent = {
      wer: "Total word edits divided by reference words. Silence is scored separately. Lower is better.",
      match: "Share of spoken clips matching the full reference or a listed alternative. Higher is better.",
      rtf: "Total decode time divided by total audio time. Below 1× means faster than playback.",
      size: "Complete model files on disk for these exact conversions, in decimal megabytes.",
      rss: "Peak resident memory of the measured process. The runtime and model both contribute.",
      load: "Model initialization in a fresh process with downloaded weights. Files may be in the OS cache.",
    }[metric];
  }
  $("metric").onchange = compare;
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
  const featured = corpus.find((c) => c.lang === "de" && c.category === "education") ?? corpus[0];
  $("feature-context").textContent = featured.context ?? "";
  $("feature-context").lang = featured.lang;
  $("feature-ref").textContent = "“" + featured.reference + "”";
  $("feature-ref").lang = featured.lang;
  $("feature-lang").textContent = languages[featured.lang] + " · " + cases[featured.category];
  const player = $("featured-audio");
  player.src = featured.audio;
  const button = $("play-feature");
  button.disabled = false;
  const peaks = waves[featured.id];
  const peakMax = Math.max(...peaks, 0.001);
  const canvas = $("wave");
  const ctx = canvas.getContext("2d");
  function paint() {
    const fraction = player.currentTime / featured.seconds;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    peaks.forEach((peak, i) => {
      const step = canvas.width / peaks.length,
        h = Math.max(3, (peak / peakMax) * (canvas.height - 10));
      ctx.fillStyle = i / peaks.length < fraction ? "#112f28" : "#527858";
      ctx.fillRect(i * step, (canvas.height - h) / 2, Math.max(1, step - 2), h);
    });
    $("elapsed").textContent =
      (player.currentTime || 0).toFixed(1) + " / " + featured.seconds.toFixed(1) + " s";
  }
  button.onclick = async () => {
    if (player.paused) {
      try {
        await player.play();
      } catch {
        $("status").textContent = "Audio could not play on this device.";
      }
    } else player.pause();
  };
  player.onplay = () => {
    $("clip-audio").pause();
    button.textContent = "Ⅱ Pause";
  };
  player.onpause = () => {
    button.textContent = "▶ Play clip";
  };
  $("clip-audio").onplay = () => player.pause();
  player.ontimeupdate = paint;
  paint();
  $("open-feature").onclick = () => {
    $("lang").value = featured.lang;
    chooseCategory(featured.category, featured.id);
  };
}
start().catch((error) => {
  $("status").textContent = "Benchmark data could not load. " + error.message;
});
