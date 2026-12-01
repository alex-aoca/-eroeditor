
async function loadFFmpeg() {
  if (ffmpeg) return;

  ffmpeg = new FFmpeg();

  ffmpeg.on("progress", ({ progress: value }) => {
    showProgress(
      10 + Math.min(85, value * 85),
      "Uniendo fragmentos..."
    );
  });

  const workerBase =
    "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm";

  const coreBase =
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd";

  await ffmpeg.load({
    classWorkerURL: await toBlobURL(
      `${workerBase}/worker.js`,
      "text/javascript"
    ),

    coreURL: await toBlobURL(
      `${coreBase}/ffmpeg-core.js`,
      "text/javascript"
    ),

    wasmURL: await toBlobURL(
      `${coreBase}/ffmpeg-core.wasm`,
      "application/wasm"
    )
  });
}
