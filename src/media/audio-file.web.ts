export async function readAudio(uri: string) {
  const r = await fetch(uri),
    blob = await r.blob();
  if (blob.size > 5_000_000)
    throw Error("La grabación supera 5 MB. Grabá una frase más corta.");
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(Error("No pudimos leer la grabación."));
    reader.readAsDataURL(blob);
  });
  return { base64, mime: blob.type.split(";")[0] || "audio/webm" };
}
export function removeAudio(uri: string) {
  if (uri.startsWith("blob:")) URL.revokeObjectURL(uri);
}
