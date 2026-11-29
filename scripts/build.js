import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
process.chdir(root);
const dist = path.join(root, "dist");
await rm(dist, { recursive: true, force: true });
await cp("site", dist, { recursive: true });
const readJSON = async (file) => JSON.parse(await readFile("site/data/" + file + ".json", "utf8"));
const [clips, runs] = await Promise.all(["corpus", "runs"].map(readJSON));
const byId = new Map(clips.map((c) => [c.id, c]));
const paths = new Set(clips.map((c) => c.audio));
if (!clips.length || byId.size !== clips.length || paths.size !== clips.length)
  throw new Error("Empty or duplicate corpus entries");
const waves = {};
for (const clip of clips) {
  if (
    !/^audio\/[a-z0-9-]+\.flac$/.test(clip.audio) ||
    !["en", "de", "fr", "es"].includes(clip.lang) ||
    !["basics", "education", "game", "control"].includes(clip.category) ||
    (!clip.reference && clip.source !== "silence")
  )
    throw new Error("Invalid clip metadata: " + clip.id);
  const file = path.join("site", clip.audio);
  if (
    createHash("sha256")
      .update(await readFile(file))
      .digest("hex") !== clip.sha256
  )
    throw new Error("Bad audio checksum: " + clip.id);
  const bytes = execFileSync("ffmpeg", [
    "-v",
    "error",
    "-i",
    file,
    "-f",
    "f32le",
    "-ar",
    "16000",
    "-ac",
    "1",
    "-",
  ]);
  const count = bytes.length / 4;
  if (Math.abs(count / 16000 - clip.seconds) > 0.001 || count === 0)
    throw new Error("Wrong clip duration: " + clip.id);
  const bins = 96;
  waves[clip.id] = Array.from({ length: bins }, (_, n) => {
    let peak = 0;
    for (let i = Math.floor((n * count) / bins); i < Math.floor(((n + 1) * count) / bins); i++)
      peak = Math.max(peak, Math.abs(bytes.readFloatLE(i * 4)));
    return Number(peak.toFixed(3));
  });
}
for (const name of await readdir("site/audio"))
  if (name.endsWith(".flac") && !paths.has("audio/" + name)) throw new Error("Unlisted recording: " + name);
const pcmByClip = new Map();
if (!runs.length || new Set(runs.map((r) => r.id)).size !== runs.length)
  throw new Error("Empty or duplicate runs");
for (const run of runs) {
  if (
    !run.revision ||
    !run.hardware ||
    run.results.length !== clips.length ||
    new Set(run.results.map((r) => r.clip)).size !== clips.length
  )
    throw new Error("Incomplete run: " + run.id);
  for (const row of run.results) {
    const clip = byId.get(row.clip);
    if (
      !clip ||
      row.audioSha256 !== clip.sha256 ||
      typeof row.transcript !== "string" ||
      !(row.seconds > 0) ||
      row.duration !== clip.seconds ||
      !row.pcmSha256 ||
      (pcmByClip.has(row.clip) && pcmByClip.get(row.clip) !== row.pcmSha256)
    )
      throw new Error("Unmatched run result: " + run.id + " / " + row.clip);
    pcmByClip.set(row.clip, row.pcmSha256);
  }
}
await writeFile(path.join(dist, "data/waveforms.json"), JSON.stringify(waves));

// Normalize platform-specific evidence for side-by-side inspection. Keep the raw reports intact.
const probe = async (name) =>
  JSON.parse(await readFile("research/probes/2026-11-29-" + name + ".json", "utf8"));
const apple = await probe("apple-transcripts");
const compact = await probe("whisper-tiny-web");
const platformRuns = [
  { name: "Whisper Tiny q8 · Chrome", results: compact.results },
  {
    name: "Apple SpeechTranscriber · macOS",
    results: apple.rows.map((r) => ({
      clip: r.id,
      audioSha256: r.sha256,
      transcript: r.transcript,
      seconds: r.wallSeconds,
    })),
  },
];
// Each Parakeet probe file represents one browser profile and precision.
for (const file of (await readdir("research/probes"))
  .filter((name) => /^\d{4}-\d{2}-\d{2}-parakeet-.*\.json$/u.test(name))
  .sort()) {
  const report = JSON.parse(await readFile(path.join("research/probes", file), "utf8"));
  if (!report.parakeet?.records || report.parakeet.records.length !== clips.length) continue;
  const browser = report.browser[0].toUpperCase() + report.browser.slice(1);
  platformRuns.push({
    name: "Parakeet int8 · " + browser,
    results: report.parakeet.records.map((r) => ({
      clip: r.id,
      audioSha256: r.audioSha256,
      transcript: r.text,
      seconds: r.recognitionMs / 1000,
    })),
  });
}
for (const run of platformRuns) {
  if (new Set(run.results.map((r) => r.clip)).size !== run.results.length)
    throw new Error("Duplicate platform result");
  for (const r of run.results)
    if (
      byId.get(r.clip)?.sha256 !== r.audioSha256 ||
      typeof r.transcript !== "string" ||
      !Number.isFinite(r.seconds) ||
      r.seconds < 0
    )
      throw new Error("Invalid platform result: " + r.clip);
}
await writeFile(path.join(dist, "data/platform-runs.json"), JSON.stringify(platformRuns));

const fonts = path.join(dist, "fonts");
await mkdir(fonts, { recursive: true });
for (const [pkg, file, dest] of [
  ["@fontsource-variable/dm-sans", "files/dm-sans-latin-wght-normal.woff2", "dm.woff2"],
  ["@fontsource/instrument-serif", "files/instrument-serif-latin-400-normal.woff2", "instrument.woff2"],
  [
    "@fontsource/instrument-serif",
    "files/instrument-serif-latin-400-italic.woff2",
    "instrument-italic.woff2",
  ],
  ["@fontsource-variable/dm-sans", "LICENSE", "DM-Sans-LICENSE"],
  ["@fontsource/instrument-serif", "LICENSE", "Instrument-Serif-LICENSE"],
])
  await cp(path.join("node_modules", pkg, file), path.join(fonts, dest));

const esc = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
async function article(file) {
  const md = await readFile(file, "utf8");
  const prefix = path.relative(path.dirname(file), ".") || ".";
  const title = md.match(/^# (.+)$/m)?.[1] ?? path.basename(file);
  const html = Bun.markdown.html(md).replace(/href="([^"]+)"/gu, (original, href) => {
    if (/^(?:[a-z]+:|#|\/)/iu.test(href)) return original;
    const [pathname, fragment] = href.split("#", 2);
    const dest = path
      .normalize(path.join(path.dirname(file), decodeURIComponent(pathname)))
      .replace(/^site\//u, "")
      .replace(/\.md$/u, ".html");
    return (
      'href="' + encodeURI(path.relative(path.dirname(file), dest)) + (fragment ? "#" + fragment : "") + '"'
    );
  });
  const prompt = file.startsWith("research/prompts/");
  const articlePath = path.join(dist, file.replace(/\.md$/u, ".html"));
  await writeFile(
    articlePath,
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Speech-to-text bench</title><link rel="icon" href="data:,"><link rel="stylesheet" href="${prefix}/style.css"></head><body><header class="mast"><a class="brand" href="${prefix}/index.html">← Speech-to-text bench</a><a class="source-link" href="https://github.com/cdeil/speech-to-text-bench" aria-label="Speech-to-text bench on GitHub">GitHub <span aria-hidden="true">↗</span></a></header><main class="article">${prompt ? '<div class="tools"><button id="copy" type="button">Copy prompt</button><a href="./' + path.basename(file) + '">Plain text</a><span role="status" id="copy-status"></span></div>' : ""}${html}</main>${prompt ? '<script type="module" src="' + prefix + '/copy.js"></script>' : ""}</body></html>`,
  );
}
for (const dir of ["research", "research_notes", "reports"]) {
  await cp(dir, path.join(dist, dir), { recursive: true });
  for (const entry of await readdir(dir, { recursive: true }))
    if (entry.endsWith(".md")) await article(path.join(dir, entry));
}
await mkdir(path.join(dist, "scripts"), { recursive: true });
for (const script of ["transcribe.py", "build_corpus.py"])
  await cp("scripts/" + script, path.join(dist, "scripts", script));
await cp("LICENSE", path.join(dist, "LICENSE"));
// Validate the distributable tree, including links rewritten from repository Markdown.
const missing = [];
for (const file of await readdir(dist, { recursive: true })) {
  if (!file.endsWith(".html")) continue;
  const html = await readFile(path.join(dist, file), "utf8");
  for (const [, href] of html.matchAll(/\b(?:href|src)="([^"]+)"/gu)) {
    if (/^(?:[a-z]+:|#|\/\/)/iu.test(href)) continue;
    const pathname = decodeURIComponent(href.split(/[?#]/u)[0]);
    const target = path.resolve(dist, path.dirname(file), pathname);
    const info = await stat(target).catch(() => null);
    if (!target.startsWith(dist + path.sep) && target !== dist) missing.push(file + " → " + href);
    else if (!info || (info.isDirectory() && !(await Bun.file(path.join(target, "index.html")).exists())))
      missing.push(file + " → " + href);
  }
}
if (missing.length) throw new Error("Broken site links:\n" + missing.join("\n"));
console.log(
  "Built " +
    clips.length +
    " playable recordings and " +
    clips.length * runs.length +
    " verified transcripts.",
);
