import * as ImageManipulator from "expo-image-manipulator";

export async function compressPhoto(
  uri: string,
): Promise<{ uri: string; base64: string } | null> {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 768 } }],
      {
        compress: 0.7,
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
