import React, { useEffect, useRef, useState } from "react";
import { Image, Platform, View } from "react-native";
import { useApp } from "../data/AppContext";
import { apiBase } from "../assistant/client";
import { pickFoodImage } from "../media/images";
import {
  labelDraftSchema,
  LabelDraft,
  productFromLabel,
} from "../domain/label";
import { FoodProduct } from "../domain/food";
import { Button, Field, NumberField, Sheet, T, shared } from "../ui/components";
import { FoodProductReview } from "./FoodProductReview";
type Picked = NonNullable<Awaited<ReturnType<typeof pickFoodImage>>>;
export function LabelFood({ date }: { date: string }) {
  const { state } = useApp();
  const [open, setOpen] = useState(false),
    [image, setImage] = useState<Picked | null>(null),
    [draft, setDraft] = useState<LabelDraft | null>(null),
    [product, setProduct] = useState<FoodProduct | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function close() {
    controller.current?.abort();
    controller.current = null;
    setImage(null);
    setDraft(null);
    setProduct(null);
    setOpen(false);
    setBusy(false);
    setError("");
  }
  async function pick(camera: boolean) {
    setError("");
    try {
      const i = await pickFoodImage(camera);
      if (i) {
        setImage(i);
        setDraft(null);
        setProduct(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo abrir la imagen.");
    }
  }
  async function analyze() {
    if (!image || controller.current) return;
    const a = new AbortController();
    controller.current = a;
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`${apiBase(state)}/api/media/image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: a.signal,
        body: JSON.stringify({
          kind: "label",
          mime: image.mime,
          base64: image.base64,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error ?? "No se pudo leer la etiqueta.");
      if (!a.signal.aborted) setDraft(labelDraftSchema.parse(data.draft));
    } catch (e) {
      if (!a.signal.aborted)
        setError(
          e instanceof Error ? e.message : "No pudimos leer la etiqueta.",
        );
    } finally {
      if (controller.current === a) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <>
      <Button
        icon="camera-outline"
        variant="secondary"
        onPress={() => setOpen(true)}
      >
        Fotografiar etiqueta
      </Button>
      <Sheet visible={open} title="Revisemos la etiqueta" onClose={close}>
        {product ? (
          <FoodProductReview product={product} date={date} onSaved={close} />
        ) : (
          <>
            <T muted>
              Elegí una foto clara de la tabla y el tamaño del envase. Al tocar
              Analizar se envía a Groq; la app no guarda la foto en el historial
              ni en el servidor.
            </T>
            <View style={[shared.row, { flexWrap: "wrap" }]}>
              <Button
                disabled={busy}
                variant="secondary"
                onPress={() => void pick(false)}
              >
                Elegir imagen
              </Button>
              {Platform.OS !== "web" && (
                <Button
                  disabled={busy}
                  variant="secondary"
                  onPress={() => void pick(true)}
                >
                  Tomar foto
                </Button>
              )}
            </View>
            {image && (
              <>
                <Image
                  source={{ uri: image.uri }}
                  resizeMode="contain"
                  style={{ height: 210, width: "100%", borderRadius: 16 }}
                />
                <Button loading={busy} onPress={() => void analyze()}>
                  Analizar etiqueta con Groq
                </Button>
              </>
            )}
            {draft && <LabelEditor value={draft} onChange={setDraft} />}{" "}
            {draft && (
              <Button
                onPress={() => {
                  try {
                    setProduct(productFromLabel(draft));
                    setError("");
                  } catch (e) {
                    setError(
                      e instanceof Error ? e.message : "Revisá los datos.",
                    );
                  }
                }}
              >
                Confirmar datos y elegir cantidad
              </Button>
            )}
            {!!error && <T style={shared.error}>{error}</T>}
          </>
        )}
      </Sheet>
    </>
  );
}
export function LabelEditor({
  value: d,
  onChange,
}: {
  value: LabelDraft;
  onChange: (v: LabelDraft) => void;
}) {
  return (
    <View style={{ gap: 12 }}>
      <T style={shared.title}>Revisá lo que leímos</T>
      {d.warnings.map((w, i) => (
        <T key={i} muted>
          {w}
        </T>
      ))}
      <Field
        label="Producto"
        value={d.name}
        onChangeText={(name) => onChange({ ...d, name })}
      />
      <Field
        label="Marca"
        value={d.brand}
        onChangeText={(brand) => onChange({ ...d, brand })}
      />
      <T style={shared.label}>Los valores corresponden a</T>
      <View style={[shared.row, { flexWrap: "wrap" }]}>
        {(["100g", "100ml", "serving", "100unknown"] as const).map(
          (basis, i) => (
            <Button
              key={basis}
              variant={d.basis === basis ? "primary" : "secondary"}
              onPress={() => onChange({ ...d, basis })}
            >
              {["100 g", "100 ml", "Una porción", "Sin confirmar"][i]}
            </Button>
          ),
        )}
      </View>
      <View style={shared.row}>
        {(["kcal", "kJ", "unknown"] as const).map((energyUnit) => (
          <Button
            key={energyUnit}
            variant={d.energyUnit === energyUnit ? "primary" : "secondary"}
            onPress={() => onChange({ ...d, energyUnit })}
          >
            {energyUnit === "unknown" ? "Unidad sin confirmar" : energyUnit}
          </Button>
        ))}
      </View>
      {(["calories", "protein", "carbs", "fat"] as const).map((k, i) => (
        <Field
          key={k}
          label={
            [
              "Energía de esa columna",
              "Proteína · g",
              "Carbohidratos · g",
              "Grasas · g",
            ][i]
          }
          keyboardType="decimal-pad"
          value={d.nutrients[k] === null ? "" : String(d.nutrients[k])}
          placeholder="Sin dato · no equivale a cero"
          onChangeText={(s) => {
            const n = s.trim() === "" ? null : Number(s.replace(",", "."));
            if (n === null || Number.isFinite(n))
              onChange({ ...d, nutrients: { ...d.nutrients, [k]: n } });
          }}
        />
      ))}
      {(["servingSize", "packageSize"] as const).map((k) => (
        <View key={k} style={{ gap: 8 }}>
          <T style={shared.label}>
            {k === "servingSize"
              ? "Tamaño de una porción"
              : "Tamaño del envase"}{" "}
            · {d[k] ? "confirmá cantidad y unidad" : "sin dato"}
          </T>
          {d[k] ? (
            <>
              <NumberField
                label="Cantidad"
                value={d[k]!.amount}
                min={0.01}
                max={100000}
                onChange={(amount) =>
                  onChange({ ...d, [k]: { ...d[k], amount } })
                }
              />
              <View style={shared.row}>
                {(["g", "ml"] as const).map((unit) => (
                  <Button
                    key={unit}
                    variant={d[k]!.unit === unit ? "primary" : "secondary"}
                    onPress={() => onChange({ ...d, [k]: { ...d[k], unit } })}
                  >
                    {unit}
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  onPress={() => onChange({ ...d, [k]: null })}
                >
                  Dejar sin dato
                </Button>
              </View>
            </>
          ) : (
            <Button
              variant="ghost"
              onPress={() => onChange({ ...d, [k]: { amount: 1, unit: "g" } })}
            >
              Completar tamaño
            </Button>
          )}
        </View>
      ))}
    </View>
  );
}
