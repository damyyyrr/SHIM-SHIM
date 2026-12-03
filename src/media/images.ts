import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
export async function pickFoodImage(camera = false) {
  if (camera) {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted)
      throw Error(
        "No hay permiso de cámara. Podés elegir una imagen o registrar manualmente.",
      );
  }
  const result = await (
    camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync
  )({ mediaTypes: ["images"], quality: 0.85 });
  if (result.canceled) return null;
  const a = result.assets[0];
  const ctx = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > 1600)
    ctx.resize(a.width >= a.height ? { width: 1600 } : { height: 1600 });
  const image = await ctx.renderAsync();
  try {
    const saved = await image.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.8,
      base64: true,
    });
    if (!saved.base64 || saved.base64.length > 2_666_668)
      throw Error(
        "La imagen es demasiado grande. Recortá la etiqueta y probá de nuevo.",
      );
    return {
      uri: saved.uri,
      base64: saved.base64,
      mime: "image/jpeg" as const,
    };
  } finally {
    image.release();
    ctx.release();
  }
}
