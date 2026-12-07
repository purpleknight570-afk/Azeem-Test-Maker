import type { SyllabusImageInput } from "../types/exam";

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const MAX_DIMENSION = 2048;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function fileToSyllabusImage(file: File): Promise<SyllabusImageInput> {
  const mimeType = ALLOWED_MIME_TYPES.has(file.type)
    ? (file.type as SyllabusImageInput["mimeType"])
    : "image/png";

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image file."));
    };
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });

  // Load into Image so we can downscale oversized screenshots while keeping crisp text
  const img = await loadImageFromDataUrl(dataUrl);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));

  if (scale >= 1 && ALLOWED_MIME_TYPES.has(file.type) && file.size <= 3 * 1024 * 1024) {
    const base64 = dataUrl.split(",")[1] ?? "";
    return {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name || "Screenshot.png",
      mimeType,
      dataBase64: base64,
      sizeBytes: Math.round((base64.length * 3) / 4),
    };
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering unavailable.");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const outMime: SyllabusImageInput["mimeType"] =
    mimeType === "image/png" ? "image/png" : "image/jpeg";
  const exported = canvas.toDataURL(outMime, 0.9);
  const base64 = exported.split(",")[1] ?? "";

  return {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name || "Screenshot.png",
    mimeType: outMime,
    dataBase64: base64,
    sizeBytes: Math.round((base64.length * 3) / 4),
  };
}

export function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image."));
    img.src = dataUrl;
  });
}

export function buildDataUrl(image: SyllabusImageInput): string {
  return `data:${image.mimeType};base64,${image.dataBase64}`;
}
