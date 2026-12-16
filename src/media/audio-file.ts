import { File } from "expo-file-system";
export async function readAudio(uri: string) {
  const f = new File(uri);
  if (f.size > 5_000_000)
    throw Error("La grabación supera 5 MB. Grabá una frase más corta.");
  return { base64: await f.base64(), mime: "audio/mp4" };
}
export function removeAudio(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}
