const VERSION = "1.2.3";
const REVISION = "cd95f7bb97fd0757ab1bd6d5eff513cfcd7a2a10";
const SDK = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-audio@${VERSION}`;
const MODEL = `https://huggingface.co/litert-community/parakeet-tdt-0.6b-v3/resolve/${REVISION}/parakeet_tdt_0.6b_v3_5s_i8_stateful.litertlm`;
const SIZE = 614588752;
const CACHE = `speech-to-text-bench-parakeet-${REVISION}`;
const RATE = 16000;

async function modelBytes(remember) {
  let cache;
  try {
    cache = await globalThis.caches?.open(CACHE);
  } catch {
    /* Private browsing may disallow storage. */
  }
  const cached = await cache?.match(MODEL);
  if (cached) {
    const bytes = new Uint8Array(await cached.arrayBuffer());
    if (bytes.length === SIZE) return { bytes, saved: true };
    await cache.delete(MODEL);
  }
  const response = await fetch(MODEL, { credentials: "omit" });
  if (!response.ok || !response.body) throw new Error(`Model download returned HTTP ${response.status}.`);
  const quota = await navigator.storage?.estimate?.().catch(() => undefined);
  const enough = !quota?.quota || quota.quota - (quota.usage || 0) >= SIZE;
  // Retain the same response in memory even if disk caching fails part way through.
  const saving =
    remember && cache && enough
      ? cache.put(MODEL, response.clone()).then(
          () => true,
          () => false,
        )
      : false;
  const bytes = new Uint8Array(SIZE);
  let received = 0,
    lastPercent = -1;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (received + value.length > SIZE) throw new Error("Unexpected model size.");
    bytes.set(value, received);
    received += value.length;
    const percent = Math.floor((100 * received) / SIZE);
    if (percent !== lastPercent) self.postMessage({ type: "progress", percent });
    lastPercent = percent;
  }
  const saved = await saving;
  if (received !== SIZE) {
    if (saved) await cache.delete(MODEL);
    throw new Error("The model download was incomplete.");
  }
  return { bytes, saved };
}

function runWorker() {
  let recognizer;
  self.onmessage = async ({ data }) => {
    try {
      if (data.action === "load") {
        const { AudioTranscriber } = await import(`${SDK}/audio_bundle.mjs`);
        const files = {
          wasmLoaderPath: `${SDK}/wasm/audio_wasm_module_internal.js`,
          wasmBinaryPath: `${SDK}/wasm/audio_wasm_module_internal.wasm`,
        };
        const { bytes, saved } = await modelBytes(data.remember);
        self.postMessage({ type: "initializing" });
        recognizer = await AudioTranscriber.createFromOptions(files, {
          baseOptions: { modelAssetBuffer: bytes, delegate: "CPU" },
          sampleRateHz: RATE,
        });
        self.postMessage({ type: "ready", saved });
      } else if (data.action === "transcribe") {
        const start = performance.now();
        const result = await recognizer.transcribe(data.pcm, true);
        self.postMessage({
          type: "result",
          text: result.text,
          milliseconds: performance.now() - start,
          duration: data.pcm.length / RATE,
        });
      }
    } catch (error) {
      self.postMessage({ type: "failure", action: data.action, message: error.message || String(error) });
    }
  };
}

let decoder;
async function mono16k(bytes) {
  const ctx = (decoder ??= new OfflineAudioContext(1, 1, RATE));
  const decoded = await ctx.decodeAudioData(bytes);
  if (!decoded.length || decoded.sampleRate !== RATE) throw new Error("Could not decode audio at 16 kHz.");
  if (decoded.numberOfChannels === 1) return decoded.getChannelData(0).slice();
  const mono = new Float32Array(decoded.length);
  for (let c = 0; c < decoded.numberOfChannels; c++) {
    const channel = decoded.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / decoded.numberOfChannels;
  }
  return mono;
}

function runPage() {
  const $ = (id) => document.getElementById(id);
  const rows = new Map();
  let state = "empty",
    worker,
    selected,
    objectUrl,
    receivedAt,
    recognitionTimeout;
  const simd = Uint8Array.from(atob("AGFzbQEAAAABBwFgAnt7AXsDAgEACgsBCQAgACAB/YACCw=="), (byte) =>
    byte.charCodeAt(0),
  );
  // One i8x16.relaxed_swizzle instruction: fail before downloading weights on unsupported browsers.
  const supported = !!globalThis.WebAssembly?.validate(simd) && typeof Worker !== "undefined";
  function update() {
    $("load").hidden = state !== "empty";
    $("load").disabled = !supported;
    $("remember").disabled = state !== "empty" || !supported;
    $("unload").hidden = state === "empty";
    $("unload").textContent = state === "loading" ? "Cancel load" : "Unload model";
    $("forget").disabled = state !== "empty";
    $("transcribe").disabled = state !== "ready" || !selected;
    $("file").disabled = $("clip").disabled = state === "working";
  }
  async function syncCache() {
    try {
      const saved =
        typeof caches !== "undefined" &&
        (await caches.has(CACHE)) &&
        !!(await (await caches.open(CACHE)).match(MODEL));
      $("forget").hidden = !saved;
      $("load").textContent = saved ? "Load saved model" : "Download and load model";
    } catch {
      $("remember").checked = false;
    }
  }
  function unload(message) {
    worker?.terminate();
    worker = null;
    clearTimeout(recognitionTimeout);
    state = "empty";
    $("status").textContent = message;
    $("progress").hidden = true;
    update();
    void syncCache();
  }
  function select(row, file) {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = file ? URL.createObjectURL(file) : undefined;
    selected = file || row;
    $("player").pause();
    if (selected) $("player").src = objectUrl ?? row.audio;
    else $("player").removeAttribute("src");
    $("player").hidden = !selected;
    $("known").hidden = !row;
    $("known").open = false;
    $("reference").textContent = row ? row.reference || "(silence)" : "";
    $("timing").textContent = "";
    $("transcript").textContent = selected
      ? "Ready to transcribe this input once the model is loaded."
      : "Choose an input and load the model.";
    update();
  }
  $("file").onchange = () => {
    if ($("file").files[0]) {
      $("clip").value = "";
      select(null, $("file").files[0]);
    }
  };
  $("clip").onchange = () => {
    $("file").value = "";
    select(rows.get($("clip").value));
  };
  function startWorker() {
    worker?.terminate();
    state = "loading";
    update();
    receivedAt = performance.now();
    $("status").textContent = "Loading runtime and checking saved model…";
    try {
      worker = new Worker(new URL(import.meta.url), { type: "module" });
      worker.onerror = (event) =>
        unload(`Browser worker failed. ${event.message || "The device may be short of memory."}`);
      worker.onmessage = ({ data }) => {
        if (data.type === "progress") {
          $("progress").hidden = false;
          $("progress").value = data.percent;
          $("status").textContent = `Downloading model · ${data.percent}%`;
        } else if (data.type === "initializing") {
          $("progress").hidden = true;
          $("status").textContent = "Starting the local recognizer…";
        } else if (data.type === "ready") {
          state = "ready";
          const storage = data.saved ? "Saved for reuse." : "In memory for this visit.";
          $("status").textContent =
            `Ready in ${((performance.now() - receivedAt) / 1000).toFixed(1)} s. ${storage}`;
          void syncCache();
        } else if (data.type === "result") {
          clearTimeout(recognitionTimeout);
          state = "ready";
          $("transcript").textContent = data.text || "(No speech recognized)";
          $("timing").textContent =
            `${data.duration.toFixed(2)} s of audio · ${Math.round(data.milliseconds)} ms recognition · ${(data.milliseconds / 1000 / data.duration).toFixed(2)}× real-time factor`;
        } else if (data.type === "failure") {
          unload(`Could not ${data.action}. ${data.message}`);
        }
        update();
      };
      worker.postMessage({
        action: "load",
        remember: $("remember").checked,
      });
    } catch (error) {
      unload(`Could not start browser worker. ${error.message}`);
    }
  }
  $("load").onclick = startWorker;
  $("unload").onclick = () => {
    if (state === "working") $("transcript").textContent = "Transcription cancelled.";
    unload("Model unloaded.");
  };
  $("forget").onclick = async () => {
    try {
      await caches.delete(CACHE);
      await syncCache();
      $("status").textContent = "Saved model deleted.";
    } catch (error) {
      $("status").textContent = `Could not delete saved model. ${error.message}`;
    }
  };
  $("transcribe").onclick = async () => {
    state = "working";
    update();
    $("timing").textContent = "";
    $("transcript").textContent = "Transcribing…";
    const target = worker;
    try {
      let bytes;
      if (selected instanceof File) bytes = await selected.arrayBuffer();
      else {
        const clip = await fetch(selected.audio);
        if (!clip.ok) throw new Error(`Clip download returned HTTP ${clip.status}.`);
        bytes = await clip.arrayBuffer();
      }
      const pcm = await mono16k(bytes);
      if (worker !== target) return;
      recognitionTimeout = setTimeout(() => {
        if (worker !== target) return;
        $("transcript").textContent = "Transcription timed out.";
        unload("The recognizer exceeded 90 seconds. Load the model again to retry.");
      }, 90000);
      target.postMessage({ action: "transcribe", pcm }, [pcm.buffer]);
    } catch (error) {
      if (worker === target) {
        state = "ready";
        $("transcript").textContent = `Could not read this input. ${error.message}`;
        update();
      }
    }
  };
  void fetch("./data/corpus.json")
    .then(async (res) => {
      if (!res.ok) throw new Error(String(res.status));
      for (const row of await res.json()) {
        const url = new URL(row.audio, location.href);
        if (url.origin !== location.origin || !row.id) continue;
        rows.set(row.id, row);
        $("clip").append(new Option(`${row.lang.toUpperCase()} · ${row.category} · ${row.id}`, row.id));
      }
    })
    .catch(() => {
      $("clip").options[0].textContent = "Corpus unavailable · choose a local file";
    });
  if (!supported)
    $("status").textContent =
      "This browser lacks the module worker or WebAssembly relaxed SIMD support required by this runtime. Use the comparison bench to explore recorded results.";
  update();
  void syncCache();
}

if (typeof document === "undefined") runWorker();
else runPage();
