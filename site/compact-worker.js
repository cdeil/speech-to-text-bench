const revision = "ff4177021cc41f7db950912b73ea4fdf7d01d8e7";
const library = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js";
let recognize;

self.onmessage = async ({ data }) => {
  try {
    if (!recognize) {
      const { env, pipeline } = await import(library);
      env.allowLocalModels = false;
      env.backends.onnx.wasm.numThreads = 1;
      recognize = await pipeline("automatic-speech-recognition", "onnx-community/whisper-tiny", {
        device: "wasm",
        dtype: "q8",
        revision,
      });
    }
    self.postMessage({ state: "ready" });
    const start = performance.now();
    const { text } = await recognize(data.pcm, {
      language: data.lang,
      task: "transcribe",
      max_new_tokens: 32,
    });
    self.postMessage({ state: "done", text, seconds: (performance.now() - start) / 1000 });
  } catch (error) {
    self.postMessage({ state: "error", message: error.message ?? String(error) });
  }
};
