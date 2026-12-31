import { decode } from "jpeg-js";
import { compressPhoto } from "./photo";

function base64ToBytes(base64: string): Uint8Array {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, "");
  const bytes: number[] = [];
  for (let index = 0; index < clean.length; index += 4) {
    const a = alphabet.indexOf(clean[index] ?? "A");
    const b = alphabet.indexOf(clean[index + 1] ?? "A");
    const c = alphabet.indexOf(clean[index + 2] ?? "A");
    const d = alphabet.indexOf(clean[index + 3] ?? "A");
    const triple = (a << 18) | (b << 12) | ((c & 63) << 6) | (d & 63);
    bytes.push((triple >> 16) & 255);
    if (clean[index + 2] !== "=") bytes.push((triple >> 8) & 255);
    if (clean[index + 3] !== "=") bytes.push(triple & 255);
  }
  return Uint8Array.from(bytes);
}

export async function assessMealPhoto(
  uri: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const compressed = await compressPhoto(uri);
  if (!compressed?.base64) {
    return { ok: false, reason: "This photo could not be opened. Take another one." };
  }
  try {
    const decoded = decode(base64ToBytes(compressed.base64), { useTArray: true });
    const { width, height, data } = decoded;
    let lumaSum = 0;
    let samples = 0;
    const gray = new Float32Array(width * height);
    for (let index = 0; index < width * height; index += 1) {
      const offset = index * 4;
      const luma =
        0.2126 * (data[offset] ?? 0) +
        0.7152 * (data[offset + 1] ?? 0) +
        0.0722 * (data[offset + 2] ?? 0);
      gray[index] = luma;
      if (index % 4 === 0) {
        lumaSum += luma;
        samples += 1;
      }
    }
    const mean = samples > 0 ? lumaSum / samples : 0;
    if (mean < 42) {
      return { ok: false, reason: "This photo is too dark. Retake it in better light." };
    }
    let laplacian = 0;
    let count = 0;
    for (let y = 1; y < height - 1; y += 2) {
      for (let x = 1; x < width - 1; x += 2) {
        const center = gray[y * width + x] ?? 0;
        const value =
          (gray[y * width + x - 1] ?? 0) +
          (gray[y * width + x + 1] ?? 0) +
          (gray[(y - 1) * width + x] ?? 0) +
          (gray[(y + 1) * width + x] ?? 0) -
          4 * center;
        laplacian += value * value;
        count += 1;
      }
    }
    const variance = count > 0 ? laplacian / count : 0;
    if (variance < 18) {
      return { ok: false, reason: "This photo looks blurry. Hold steady and retake it." };
    }
    return { ok: true };
  } catch {
    return { ok: true };
  }
}
