import React, { useState } from "react";
import { Pressable, StyleSheet, View, Linking } from "react-native";
import { COACH_EVIDENCE } from "../domain/coach-evidence";
import { loadLabel } from "../domain/equipment-training";
import { useApp } from "../data/AppContext";
import { AssistantAction, ChangeSet, Forecast } from "./types";
import { numberLabel, MealEntry } from "../domain/types";
import { Badge, Button, Icon, shared, T } from "../ui/components";
import { colors as c, fonts as f } from "../ui/theme";
import type { FoodProduct, FoodSnapshot } from "../domain/food";
const units = { g: "g", ml: "ml", serving: "porciones", package: "paquetes" };
function FoodCards({
  products,
  calculation,
}: {
  products?: FoodProduct[];
  calculation?: FoodSnapshot;
}) {
  const [all, setAll] = useState(false);
  const list = calculation ? [calculation.product] : (products ?? []);
  return (
    <View style={s.forecast}>
      <View style={shared.row}>
        <Icon name="receipt-outline" color={c.green} size={19} />
        <T style={{ fontFamily: f.rounded, fontSize: 18 }}>
          {calculation ? "Tu porción" : "Encontramos estas opciones"}
        </T>
      </View>
      {(all ? list : list.slice(0, 3)).map((p) => (
        <View key={p.id} style={s.forecastRow}>
          {!!p.brand && (
            <T muted style={{ fontSize: 11 }}>
              {p.brand}
            </T>
          )}
          <T style={{ fontFamily: f.bold }}>{p.name}</T>
          <T muted style={{ fontSize: 12 }}>
            {calculation
              ? `${numberLabel(calculation.quantity.amount)} ${units[calculation.quantity.unit]}`
              : p.packageSize
                ? `Envase de ${numberLabel(p.packageSize.amount)} ${p.packageSize.unit}`
                : "Tamaño de envase sin confirmar"}
          </T>
          <T style={{ fontFamily: f.rounded, fontSize: 22, color: c.green }}>
            {(calculation?.totals.calories ?? p.nutrients.calories) === null
              ? "Calorías sin informar"
              : `${p.source.provider === "estimate" ? "≈ " : ""}${numberLabel(calculation ? calculation.totals.calories! : p.nutrients.calories!, 0)} kcal`}
          </T>
          {!calculation && (
            <T muted style={{ fontSize: 11 }}>
              {p.basis === "100g"
                ? "Por 100 g"
                : p.basis === "100ml"
                  ? "Por 100 ml"
                  : p.basis === "serving"
                    ? "Por porción de la fuente"
                    : "Base en g/ml sin confirmar"}
            </T>
          )}
          <T muted style={{ fontSize: 10 }}>
            {p.source.provider === "estimate"
              ? "Estimación · porción asumida"
              : p.source.attribution}
          </T>
          {calculation && (
            <T muted style={{ fontSize: 13 }}>
              {(["protein", "carbs", "fat"] as const)
                .map(
                  (key, i) =>
                    `${["Proteína", "Carbohidratos", "Grasas"][i]}: ${calculation.totals[key] === null ? "sin dato" : numberLabel(calculation.totals[key]!) + " g"}`,
                )
                .join(" · ")}
            </T>
          )}
          {p.source.assumptions?.map((assumption, i) => (
            <T key={i} muted style={{ fontSize: 13 }}>
              Supuesto: {assumption}
            </T>
          ))}
        </View>
      ))}
      {list.length > 3 && (
        <Button variant="ghost" onPress={() => setAll(!all)}>
          {all ? "Ver menos" : `Ver las ${list.length} opciones`}
        </Button>
      )}
      {!list.length && (
        <T muted>Contame qué comiste para estimar una porción habitual.</T>
      )}
    </View>
  );
}

function describeChange(change: ChangeSet) {
  const lines: string[] = [];
  const labels: Record<string, string> = {
    name: "Nombre",
    sets: "Series",
    minReps: "Reps mínimas",
    maxReps: "Reps máximas",
    initialWeight: "Carga inicial (kg)",
    increment: "Incremento (kg)",
    targetRir: "Reserva (RIR)",
    restSeconds: "Descanso (s)",
    weeklyTarget: "Sesiones por semana",
    goal: "Meta",
    notes: "Notas",
  };
  for (const patch of change.patches) {
    const before = patch.before as Record<string, any> | null,
      after = patch.after as Record<string, any> | null;
    if (!after) {
      lines.push(`Quitar ${before?.name ?? before?.routineName ?? "registro"}`);
      continue;
    }
    if (patch.collection === "activeSessions") {
      lines.push(`Solo esta sesión · ${after.routineName}`);
      for (const item of after.exercises ?? [])
        lines.push(
          `${item.exercise.name}: ${item.sets.length} series · ${item.sets.map((s: any) => `${s.weight} ${loadLabel(item.exercise)} × ${s.reps}`).join(" / ")}`,
        );
      for (const item of before?.exercises ?? [])
        if (
          !after.exercises.some((e: any) => e.exercise.id === item.exercise.id)
        )
          lines.push(
            `Hoy omitimos ${item.exercise.name}; se conserva en la rutina.`,
          );
    } else if (patch.collection === "routines") {
      for (const exercise of after.exercises ?? []) {
        const old = before?.exercises?.find((e: any) => e.id === exercise.id);
        if (!old)
          lines.push(
            `${exercise.name}: ${exercise.sets} × ${exercise.minReps}–${exercise.maxReps} · ${numberLabel(exercise.initialWeight)} ${loadLabel(exercise)}`,
          );
        else {
          if (old.equipment?.snapshot.id !== exercise.equipment?.snapshot.id)
            lines.push(
              `${exercise.name} · equipo: ${old.equipment?.snapshot.name ?? "sin vincular"} → ${exercise.equipment?.snapshot.name ?? "sin vincular"}`,
            );
          for (const key of Object.keys(labels))
            if (old[key] !== exercise[key])
              lines.push(
                `${exercise.name} · ${labels[key]}: ${old[key]} → ${exercise[key]}`,
              );
        }
      }
      if (before && before.name !== after.name)
        lines.push(`Nombre: ${before.name} → ${after.name}`);
    } else if (patch.collection === "profiles") {
      for (const item of after.foodLibrary ?? [])
        if (
          JSON.stringify(item) !==
          JSON.stringify(
            before?.foodLibrary?.find((v: any) => v.id === item.id),
          )
        )
          lines.push(
            `${item.kind === "recipe" ? "Receta" : "Habitual"}: ${item.name} · ${item.ingredients.length} ingredientes · rinde ${item.yieldServings} · alias: ${item.aliases.join(", ") || "ninguno"}`,
          );
      for (const item of before?.foodLibrary ?? [])
        if (!after.foodLibrary?.some((v: any) => v.id === item.id))
          lines.push(
            `Olvidar habitual: ${item.name}; se conservan registros anteriores.`,
          );
      for (const key of Object.keys(labels))
        if (before?.[key] !== after[key] && after[key] !== undefined)
          lines.push(`${labels[key]}: ${before?.[key] ?? "—"} → ${after[key]}`);
      for (const key of ["calories", "protein", "carbs", "fat"])
        if (before?.nutritionTargets?.[key] !== after.nutritionTargets?.[key])
          lines.push(
            `${({ calories: "Energía (kcal)", protein: "Proteína (g)", carbs: "Carbohidratos (g)", fat: "Grasas (g)" } as Record<string, string>)[key]}: ${before?.nutritionTargets?.[key] ?? 0} → ${after.nutritionTargets?.[key]}`,
          );
    } else if (patch.collection === "meals") {
      lines.push(
        `${after.slot} · ${after.name} · ${after.food ? `${after.food.quantity.amount} ${units[after.food.quantity.unit as keyof typeof units]}` : `${after.portions} porciones`} · ${after.food?.product.source.provider === "estimate" ? "≈ " : ""}${Math.round(after.nutrition.calories * after.portions)} kcal`,
      );
      if (after.food)
        lines.push(
          after.food.product.source.provider === "estimate"
            ? `Estimación · ${after.food.product.variant ?? "Porción asumida"}`
            : after.food.product.source.attribution,
        );
      if (after.food?.product.source.provider === "estimate")
        lines.push(
          `Macros aproximados · proteína ${numberLabel(after.nutrition.protein)} g · carbohidratos ${numberLabel(after.nutrition.carbs)} g · grasas ${numberLabel(after.nutrition.fat)} g`,
        );
      for (const assumption of after.food?.product.source.assumptions ?? [])
        lines.push(`Supuesto: ${assumption}`);
    }
  }
  return lines;
}
export function ForecastCards({ forecasts }: { forecasts: Forecast[] }) {
  const [all, setAll] = useState(false),
    [detail, setDetail] = useState("");
  return (
    <View style={s.forecast}>
      <View style={shared.row}>
        <Icon name="trending-up-outline" color={c.green} size={18} />
        <T style={{ fontFamily: f.bold, fontSize: 13 }}>
          Tu próxima subida de carga
        </T>
      </View>
      {(all ? forecasts : forecasts.slice(0, 3)).map((item) => (
        <Pressable
          key={item.exerciseId}
          accessibilityRole="button"
          accessibilityLabel={`Ver cálculo de ${item.exercise}`}
          onPress={() =>
            setDetail(detail === item.exerciseId ? "" : item.exerciseId)
          }
          style={s.forecastRow}
        >
          <View style={shared.between}>
            <T style={{ fontFamily: f.bold, flex: 1 }}>{item.exercise}</T>
            <T style={{ fontFamily: f.bold, color: c.green }}>
              {numberLabel(item.currentWeight)} → {numberLabel(item.nextWeight)}{" "}
              {item.loadLabel ?? "kg"}
            </T>
          </View>
          <T muted style={{ fontSize: 11 }}>
            {item.currentReps.length
              ? item.currentReps.join(" / ") + " reps"
              : "Sin series registradas"}{" "}
            · objetivo {item.targetReps}
          </T>
          <View style={[shared.row, { flexWrap: "wrap", gap: 6 }]}>
            <Badge
              background={item.basis === "ready" ? c.greenSoft : c.yellowSoft}
              color={item.basis === "ready" ? c.green : "#876D39"}
            >
              {item.basis === "ready"
                ? "Podés evaluarlo en la próxima sesión"
                : item.sessionsUntilIncrease
                  ? `${item.basis === "scenario" ? "Escenario" : "Estimación"}: ${item.sessionsUntilIncrease} sesiones`
                  : "Faltan registros o condiciones"}
            </Badge>
            {item.sample && (
              <T muted style={{ fontSize: 10 }}>
                Datos de ejemplo
              </T>
            )}
          </View>
          {detail === item.exerciseId && (
            <View style={{ gap: 6, marginTop: 5 }}>
              <T style={{ fontSize: 12 }}>{item.explanation}</T>
              {item.conditions.map((condition) => (
                <T key={condition} muted style={{ fontSize: 11 }}>
                  • {condition}
                </T>
              ))}
              {item.estimatedDays !== null && (
                <T muted style={{ fontSize: 11 }}>
                  Si mantenés la frecuencia observada: aproximadamente{" "}
                  {item.estimatedDays} días.
                </T>
              )}
            </View>
          )}
        </Pressable>
      ))}
      {forecasts.length > 3 && (
        <Button variant="ghost" onPress={() => setAll(!all)}>
          {all ? "Ver menos" : `Ver los ${forecasts.length} ejercicios`}
        </Button>
      )}
    </View>
  );
}
export function ActionCard({
  action,
  messageId,
  onReply,
}: {
  action: AssistantAction;
  messageId: string;
  onReply?: (text: string) => void;
}) {
  const { applyAssistantAction, dismissAssistantAction, undoAssistantAction } =
    useApp();
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  if (action.evidenceIds)
    return (
      <View
        style={{
          gap: 12,
          padding: 15,
          borderRadius: 16,
          backgroundColor: c.lilacSoft,
        }}
      >
        <T style={{ fontFamily: f.bold }}>En qué nos apoyamos</T>
        {action.evidenceIds.map((key) => {
          const e = COACH_EVIDENCE.find((e) => e.id === key);
          return e ? (
            <View key={key} style={{ gap: 5 }}>
              <T style={{ fontFamily: f.bold }}>{e.title}</T>
              <T style={{ fontSize: 12 }}>{e.claim}</T>
              <T muted style={{ fontSize: 11 }}>
                {e.limitations}
              </T>
              <Button
                variant="ghost"
                onPress={() => void Linking.openURL(e.url)}
              >
                {e.authors} · {e.publishedAt?.slice(0, 4) ?? "sin fecha"}
              </Button>
            </View>
          ) : null;
        })}
      </View>
    );
  if (action.foodProducts || action.foodCalculation)
    return (
      <FoodCards
        products={action.foodProducts}
        calculation={action.foodCalculation}
      />
    );
  if (action.forecasts) return <ForecastCards forecasts={action.forecasts} />;
  if (!action.change)
    return (
      <View style={[shared.row, { gap: 6 }]}>
        <Icon name="checkmark-circle-outline" size={13} color={c.muted} />
        <T muted style={{ fontSize: 11 }}>
          {action.label}
        </T>
      </View>
    );
  function run(callback: () => void) {
    try {
      callback();
      setError("");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo aplicar el cambio.",
      );
    }
  }
  const pending = action.status === "pending";
  const canUndo = action.tool !== "create_profile";
  const details = describeChange(action.change);
  const editedMeal = action.change.patches.find(
    (p) => p.collection === "meals" && p.after,
  )?.after as MealEntry | undefined;
  return (
    <View
      style={[
        s.change,
        pending && { backgroundColor: c.yellowSoft, borderColor: "#E7DDC3" },
      ]}
    >
      <View style={shared.row}>
        <Icon
          name={
            pending
              ? "git-compare-outline"
              : action.status === "applied"
                ? "checkmark-circle"
                : "return-up-back-outline"
          }
          color={pending ? "#907445" : c.green}
          size={18}
        />
        <T style={{ fontFamily: f.bold, fontSize: 13, flex: 1 }}>
          {action.label}
        </T>
      </View>
      {(expanded ? details : details.slice(0, 10)).map((line, i) => (
        <T key={i} style={{ fontSize: 12, color: c.muted }}>
          {line}
        </T>
      ))}
      {details.length > 10 && (
        <Button variant="ghost" onPress={() => setExpanded(!expanded)}>
          {expanded ? "Ver menos" : "Ver todos los detalles antes de aplicar"}
        </Button>
      )}
      {editedMeal && action.status === "applied" && onReply && (
        <Button
          variant="ghost"
          icon="create-outline"
          onPress={() =>
            onReply(
              `Corregí la cantidad de ${editedMeal.name} en ${editedMeal.slot} del ${editedMeal.date}: `,
            )
          }
        >
          Corregir cantidad
        </Button>
      )}
      {pending ? (
        <View style={shared.row}>
          <Button
            onPress={() =>
              run(() => applyAssistantAction(messageId, action.id))
            }
            style={{ flex: 1 }}
          >
            Aplicar cambios
          </Button>
          <Button
            variant="ghost"
            onPress={() => dismissAssistantAction(messageId, action.id)}
          >
            Descartar
          </Button>
        </View>
      ) : action.status === "applied" ? (
        <View style={shared.between}>
          <T style={{ fontSize: 11, color: c.green }}>Aplicado en tu app</T>
          {canUndo && (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                run(() => undoAssistantAction(messageId, action.id))
              }
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <T style={{ fontSize: 12, fontFamily: f.bold, color: c.green }}>
                Deshacer
              </T>
            </Pressable>
          )}
        </View>
      ) : (
        <T muted style={{ fontSize: 11 }}>
          {action.status === "undone"
            ? "Cambio deshecho"
            : "Propuesta descartada"}
        </T>
      )}
      {!!error && (
        <T accessibilityRole="alert" style={shared.error}>
          {error}
        </T>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  forecast: {
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 20,
    padding: 17,
    gap: 13,
  },
  forecastRow: {
    borderTopWidth: 1,
    borderColor: c.border,
    paddingTop: 13,
    gap: 8,
  },
  change: {
    backgroundColor: c.greenPale,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 18,
    padding: 16,
    gap: 9,
  },
});
