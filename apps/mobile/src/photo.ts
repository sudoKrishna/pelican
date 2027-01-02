import * as ImageManipulator from "expo-image-manipulator";

export async function compressPhoto(
  uri: string,
): Promise<{ uri: string; base64: string } | null> {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1024 } }],
      {
        compress: 0.8,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      },
    );
    if (!result.base64) {
      return null;
    }
    return { uri: result.uri, base64: result.base64 };
  } catch {
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index] ?? 0;
    const b = bytes[index + 1] ?? 0;
    const c = bytes[index + 2] ?? 0;
    const triple = (a << 16) | (b << 8) | c;
    output += alphabet[(triple >> 18) & 63];
    output += alphabet[(triple >> 12) & 63];
    output += index + 1 < bytes.length ? alphabet[(triple >> 6) & 63] : "=";
    output += index + 2 < bytes.length ? alphabet[triple & 63] : "=";
  }
  return output;
}

function looksLikeHeic(uri: string): boolean {
  return /\.(heic|heif)(\?|$)/i.test(uri);
}

export async function photoPayload(
  uri: string,
): Promise<{ uri: string; base64: string } | null> {
  const compressed = await compressPhoto(uri);
  if (compressed?.base64) {
    return compressed;
  }
  if (looksLikeHeic(uri)) {
    return null;
  }
  try {
    const retry = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 512 } }],
      {
        compress: 0.55,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      },
    );
    if (retry.base64) {
      return { uri: retry.uri, base64: retry.base64 };
    }
  } catch {
    // Fall through to the original file bytes.
  }
  try {
    const response = await fetch(uri);
    const buffer = await response.arrayBuffer();
    const base64 = bytesToBase64(new Uint8Array(buffer));
    return base64 ? { uri, base64 } : null;
  } catch {
    return null;
  }
}
