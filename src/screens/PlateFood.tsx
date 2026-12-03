import React, { useEffect, useRef, useState } from "react";
import { Image, Platform, View } from "react-native";
import { useApp } from "../data/AppContext";
import { apiBase } from "../assistant/client";
import { pickFoodImage } from "../media/images";
import {
  PlateDraft,
  plateDraftSchema,
  productFromPlate,
} from "../domain/plate";
import { FoodProduct } from "../domain/food";
import { Button, Field, NumberField, Sheet, T, shared } from "../ui/components";
import { FoodProductReview } from "./FoodProductReview";
export function PlateFood({ date }: { date: string }) {
  const { state } = useApp();
  const [open, setOpen] = useState(false),
    [image, setImage] =
      useState<Awaited<ReturnType<typeof pickFoodImage>>>(null),
    [draft, setDraft] = useState<PlateDraft | null>(null),
    [product, setProduct] = useState<FoodProduct | null>(null),
    [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  function close() {
    ctrl.current?.abort();
    ctrl.current = null;
    setImage(null);
    setDraft(null);
    setProduct(null);
    setConfirmed(false);
    setError("");
    setBusy(false);
    setOpen(false);
  }
  async function pick(camera = false) {
    try {
      const next = await pickFoodImage(camera);
      if (next) {
        setImage(next);
        setDraft(null);
        setConfirmed(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo abrir la foto.");
    }
  }
  async function analyze() {
    if (!image || ctrl.current) return;
    const a = new AbortController();
    ctrl.current = a;
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`${apiBase(state)}/api/media/image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: a.signal,
        body: JSON.stringify({
          kind: "plate",
          base64: image.base64,
          mime: image.mime,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error ?? "No pudimos estimar el plato.");
      if (!a.signal.aborted) setDraft(plateDraftSchema.parse(d.draft));
    } catch (e) {
      if (!a.signal.aborted)
        setError(e instanceof Error ? e.message : "No pudimos estimar.");
    } finally {
      if (ctrl.current === a) {
        ctrl.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <>
      <Button
        variant="ghost"
        icon="flask-outline"
        onPress={() => setOpen(true)}
      >
        Foto del plato · experimental
      </Button>
      <Sheet
        visible={open}
        title="Una aproximación, con contexto"
        onClose={close}
      >
        {product ? (
          <FoodProductReview product={product} date={date} onSaved={close} />
        ) : (
          <>
            <T muted>
              La descripción y los ingredientes son hipótesis editables, no identificaciones verificadas.
              Una foto no revela pesos, aceite ni ingredientes ocultos. Mimo
              propone un rango para la porción completa de la foto. Si tenés
              etiqueta o cantidades, usá esos datos.
            </T>
            <View style={[shared.row, { flexWrap: "wrap" }]}>
              <Button
                disabled={busy}
                variant="secondary"
                onPress={() => void pick()}
              >
                Elegir foto del plato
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
                  style={{ height: 200, width: "100%" }}
                />
                <T muted style={{ fontSize: 12 }}>
                  Al analizar enviás esta foto a Groq. La app no la conserva en
                  el historial.
                </T>
                <Button loading={busy} onPress={() => void analyze()}>
                  Estimar con Groq
                </Button>
              </>
            )}
            {draft && (
              <>
                <Field
                  label="Descripción de la porción completa"
                  value={draft.description}
                  maxLength={150}
                  onChangeText={(description) => {
                    setDraft({ ...draft, description });
                    setConfirmed(false);
                  }}
                />
                {draft.questions.map((q, i) => (
                  <T key={i} muted>
                    {q}
                  </T>
                ))}
                <T style={shared.label}>Corregí los supuestos si hace falta</T>
                {draft.assumptions.map((x, i) => (
                  <Field
                    key={i}
                    label={`Supuesto ${i + 1}`}
                    value={x}
                    maxLength={250}
                    onChangeText={(text) => {
                      setDraft({
                        ...draft,
                        assumptions: draft.assumptions.map((a, k) =>
                          k === i ? text : a,
                        ),
                      });
                      setConfirmed(false);
                    }}
                  />
                ))}
                {(["calories", "protein", "carbs", "fat"] as const).map(
                  (k, i) => (
                    <View key={k} style={{ gap: 6 }}>
                      <T style={shared.label}>
                        {
                          [
                            "Energía · kcal",
                            "Proteína · g",
                            "Carbohidratos · g",
                            "Grasas · g",
                          ][i]
                        }{" "}
                        · rango estimado
                      </T>
                      {draft[k] ? (
                        <View style={shared.row}>
                          <NumberField
                            label="Mínimo"
                            value={draft[k]!.min}
                            max={20000}
                            onChange={(min) => {
                              setDraft({ ...draft, [k]: { ...draft[k], min } });
                              setConfirmed(false);
                            }}
                          />
                          <NumberField
                            label="Máximo"
                            value={draft[k]!.max}
                            max={20000}
                            onChange={(max) => {
                              setDraft({ ...draft, [k]: { ...draft[k], max } });
                              setConfirmed(false);
                            }}
                          />
                        </View>
                      ) : (
                        <Button
                          variant="ghost"
                          onPress={() =>
                            setDraft({ ...draft, [k]: { min: 0, max: 0 } })
                          }
                        >
                          Sin dato · completar con otra fuente
                        </Button>
                      )}
                    </View>
                  ),
                )}
                <Button
                  variant={confirmed ? "primary" : "secondary"}
                  onPress={() => setConfirmed(!confirmed)}
                >
                  {confirmed
                    ? "Supuestos revisados ✓"
                    : "Confirmar que revisé porción y supuestos"}
                </Button>
                <Button
                  disabled={!confirmed}
                  onPress={() => {
                    try {
                      setProduct(productFromPlate(draft, confirmed));
                    } catch (e) {
                      setError(
                        e instanceof Error ? e.message : "Revisá los rangos.",
                      );
                    }
                  }}
                >
                  Revisar registro aproximado
                </Button>
                <T muted style={{ fontSize: 12 }}>
                  Para sumar al diario usamos el punto medio del rango. El
                  registro conserva el rango y los supuestos. Esta función
                  todavía no tiene precisión validada con tus platos.
                </T>
              </>
            )}
            {!!error && <T style={shared.error}>{error}</T>}
          </>
        )}
      </Sheet>
    </>
  );
}
