export async function compress(file) {
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 520;
  const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
  canvas
    .getContext("2d")
    .drawImage(
      img,
      (900 - img.width * scale) / 2,
      (520 - img.height * scale) / 2,
      img.width * scale,
      img.height * scale,
    );
  img.close();
  return canvas.toDataURL("image/webp", 0.78);
}
export function videoStore(id, file) {
  return new Promise((resolve, reject) => {
    const db = indexedDB.open("vexora-media", 1);
    db.onupgradeneeded = () => db.result.createObjectStore("videos");
    db.onerror = () => reject(Error("Stockage vidéo indisponible."));
    db.onsuccess = () => {
      const tx = db.result.transaction(
        "videos",
        file === undefined ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("videos");
      const request =
        file === undefined
          ? store.get(id)
          : file === null
            ? store.delete(id)
            : store.put(file, id);
      tx.oncomplete = () => {
        db.result.close();
        resolve(request.result);
      };
      tx.onabort = () => reject(Error("Impossible de stocker la vidéo."));
    };
  });
}
export async function loadVideo(id, slot) {
  try {
    const file = await videoStore(id);
    if (!slot.isConnected) return;
    if (!file) throw Error();
    const url = URL.createObjectURL(file);
    slot.innerHTML = '<video controls playsinline src="' + url + '"></video>';
    window.addEventListener("hashchange", () => URL.revokeObjectURL(url), {
      once: true,
    });
  } catch {
    slot.textContent = "Vidéo indisponible sur cet appareil.";
  }
}
