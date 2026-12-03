import React, { useEffect, useRef, useState } from "react";
import { Platform, View, Linking } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Button, Card, Field, Sheet, T, shared } from "../ui/components";
import { useApp } from "../data/AppContext";
import { apiBase } from "../assistant/client";
import { FoodProduct, foodProductSchema } from "../domain/food";
import { normalizeBarcode } from "../domain/barcode";
import { FoodProductReview } from "./FoodProductReview";
export function BarcodeFood({ date }: { date: string }) {
  const { state } = useApp();
  const [open, setOpen] = useState(false),
    [camera, setCamera] = useState(false),
    [code, setCode] = useState(""),
    [product, setProduct] = useState<FoodProduct | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const lock = useRef(false),
    controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function close() {
    controller.current?.abort();
    lock.current = false;
    setBusy(false);
    setOpen(false);
    setCamera(false);
    setProduct(null);
    setError("");
  }
  async function lookup(raw = code) {
    if (lock.current) return;
    lock.current = true;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setError("");
    setCamera(false);
    try {
      const valid = normalizeBarcode(raw);
      setCode(valid);
      const r = await fetch(
        `${apiBase(state)}/api/foods/product?id=${encodeURIComponent("off:" + valid)}`,
        { signal: abort.signal },
      );
      const data = await r.json();
      if (!r.ok) throw Error(data.error ?? "No pudimos buscar el producto.");
      if (!data.product)
        throw Error(
          "No encontramos ese producto. Revisá el código o cargá la etiqueta.",
        );
      if (!abort.signal.aborted)
        setProduct(foodProductSchema.parse(data.product));
    } catch (e) {
      if (!abort.signal.aborted)
        setError(e instanceof Error ? e.message : "No se pudo consultar.");
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        lock.current = false;
        setBusy(false);
      }
    }
  }
  return (
    <>
      <Button
        variant="secondary"
        icon="barcode-outline"
        onPress={() => {
          setOpen(true);
          setProduct(null);
          setCode("");
        }}
      >
        Escanear o ingresar código
      </Button>
      <Sheet visible={open} title="Busquemos el producto" onClose={close}>
        {product ? (
          <FoodProductReview
            key={product.id}
            product={product}
            date={date}
            onSaved={close}
          />
        ) : (
          <>
            <T muted>
              Leemos el código y consultamos la ficha. Revisá la presentación
              antes de registrarla.
            </T>
            <Field
              label="Código del envase"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={20}
            />
            <Button loading={busy} onPress={() => void lookup()}>
              Buscar código
            </Button>
            {Platform.OS === "web" ? (
              <T muted>
                En navegador, ingresá el código escrito debajo de las barras. El
                escáner está disponible en la app de Android y iOS.
              </T>
            ) : (
              <Button
                variant="secondary"
                onPress={() =>
                  void (async () => {
                    const p = await requestPermission();
                    if (p.granted) {
                      setCamera(true);
                      setError("");
                    } else
                      setError(
                        "No hay permiso de cámara. Podés ingresar el código manualmente.",
                      );
                  })()
                }
              >
                Abrir cámara
              </Button>
            )}
            {permission &&
              !permission.granted &&
              !permission.canAskAgain &&
              Platform.OS !== "web" && (
                <Button
                  variant="ghost"
                  onPress={() => void Linking.openSettings()}
                >
                  Abrir permisos del celular
                </Button>
              )}
            {camera && permission?.granted && (
              <View
                style={{ height: 260, borderRadius: 18, overflow: "hidden" }}
              >
                <CameraView
                  style={{ flex: 1 }}
                  barcodeScannerSettings={{
                    barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"],
                  }}
                  onBarcodeScanned={({ data }) => {
                    if (!lock.current) void lookup(data);
                  }}
                />
              </View>
            )}
            {!!error && <T style={shared.error}>{error}</T>}
          </>
        )}
      </Sheet>
    </>
  );
}
