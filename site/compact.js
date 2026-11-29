export function compactDemo(currentClip) {
  const start = document.querySelector("#compact-start"),
    cancel = document.querySelector("#compact-cancel");
  const status = document.querySelector("#compact-status");
  let worker, active;
  function finish(message, reset = false) {
    active = null;
    if (reset) {
      worker?.terminate();
      worker = null;
    }
    status.textContent = message;
    start.disabled = false;
    cancel.hidden = true;
  }
  cancel.onclick = () => finish("Stopped.", true);
  start.onclick = async () => {
    const clip = currentClip();
    const request = Symbol();
    active = request;
    start.disabled = true;
    cancel.hidden = false;
    status.textContent = "Preparing the recording and loading the browser model…";
    try {
      const res = await fetch(clip.audio);
      if (!res.ok) throw new Error("Recording unavailable");
      const ctx = new OfflineAudioContext(1, 1, 16000);
      const audio = await ctx.decodeAudioData(await res.arrayBuffer());
      if (active !== request) return;
      const pcm = audio.getChannelData(0).slice();
      worker ??= new Worker(new URL("./compact-worker.js", import.meta.url), { type: "module" });
      worker.onerror = () =>
        finish("The browser could not run the model. Check the connection or try another browser.", true);
      worker.onmessage = ({ data }) => {
        if (active !== request) return;
        if (data.state === "ready") status.textContent = "Recognizing " + clip.id + " locally…";
        else if (data.state === "error") finish("Could not transcribe: " + data.message, true);
        else if (data.state === "done")
          finish(clip.id + " · " + data.seconds.toFixed(2) + " s · " + (data.text.trim() || "(no words)"));
      };
      worker.postMessage({ pcm, lang: clip.lang }, [pcm.buffer]);
    } catch (error) {
      if (active === request) finish("Could not start: " + error.message, true);
    }
  };
  return () => {
    if (active) finish("Recording changed.", true);
    else status.textContent = "";
  };
}
