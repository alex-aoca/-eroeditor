
import { FFmpeg } from
  "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js";

import { fetchFile, toBlobURL } from
  "https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.2/dist/esm/index.js";

const picker = document.getElementById("files");
const joinButton = document.getElementById("join");
const fileInfo = document.getElementById("fileInfo");
const fileList = document.getElementById("fileList");
const statusText = document.getElementById("status");
const percentText = document.getElementById("percent");
const progress = document.getElementById("progress");
const download = document.getElementById("download");

let selectedFiles = [];
let outputUrl = null;
let ffmpeg = null;

function naturalSort(a, b) {
  return a.name.localeCompare(
    b.name,
    undefined,
    { numeric: true, sensitivity: "base" }
  );
}

function showProgress(value, message) {
  const amount = Math.max(0, Math.min(100, value));
  progress.style.width = amount + "%";
  percentText.textContent = Math.round(amount) + "%";
  statusText.textContent = message;
}

picker.addEventListener("change", () => {
  selectedFiles = Array.from(picker.files).sort(naturalSort);

  fileList.replaceChildren();

  selectedFiles.forEach((file) => {
    const item = document.createElement("div");
    item.className = "file-item";
    item.textContent = file.name;
    fileList.appendChild(item);
  });

  const total = selectedFiles.reduce(
    (sum, file) => sum + file.size, 0
  );

  fileInfo.textContent =
    `${selectedFiles.length} archivos · ${(total / 1024 / 1024).toFixed(1)} MB`;

  joinButton.disabled = selectedFiles.length === 0;

  download.classList.add("hidden");
  showProgress(0, "Archivos preparados");

  if (outputUrl) {
    URL.revokeObjectURL(outputUrl);
    outputUrl = null;
  }
});

async function loadFFmpeg() {
  if (ffmpeg) return;

  ffmpeg = new FFmpeg();

  ffmpeg.on("progress", ({ progress: value }) => {
    showProgress(
      10 + Math.min(85, value * 85),
      "Uniendo fragmentos..."
    );
  });

  const base =
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd";

  await ffmpeg.load({
    coreURL: await toBlobURL(
      `${base}/ffmpeg-core.js`,
      "text/javascript"
    ),
    wasmURL: await toBlobURL(
      `${base}/ffmpeg-core.wasm`,
      "application/wasm"
    )
  });
}

joinButton.addEventListener("click", async () => {
  if (!selectedFiles.length) return;

  joinButton.disabled = true;
  download.classList.add("hidden");

  try {
    showProgress(2, "Preparando FFmpeg...");
    await loadFFmpeg();

    const list = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      const name = `part_${String(i).padStart(5, "0")}.dat`;

      showProgress(
        5 + (i / selectedFiles.length) * 5,
        `Preparando ${i + 1} de ${selectedFiles.length}`
      );

      await ffmpeg.writeFile(name, await fetchFile(file));

      list.push(`file '${name}'`);
    }

    await ffmpeg.writeFile(
      "lista.txt",
      new TextEncoder().encode(list.join("\n") + "\n")
    );

    showProgress(10, "Uniendo fragmentos...");

    const exitCode = await ffmpeg.exec([
      "-f", "concat",
      "-safe", "0",
      "-i", "lista.txt",
      "-map", "0",
      "-c", "copy",
      "-movflags", "+faststart",
      "pelicula_completa.mp4"
    ]);

    if (exitCode !== 0) {
      throw new Error("FFmpeg no pudo unir los fragmentos.");
    }

    const data = await ffmpeg.readFile("pelicula_completa.mp4");

    const blob = new Blob([data], {
      type: "video/mp4"
    });

    outputUrl = URL.createObjectURL(blob);

    download.href = outputUrl;
    download.download = "pelicula_completa.mp4";
    download.classList.remove("hidden");

    showProgress(100, "¡Película terminada!");

  } catch (error) {
    console.error(error);
    showProgress(0, "Error: " + error.message);
    alert(
      "No se pudo completar la unión. Comprueba los archivos, " +
      "su compatibilidad y la memoria disponible."
    );

  } finally {
    joinButton.disabled = false;
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(console.error);
  });
}
