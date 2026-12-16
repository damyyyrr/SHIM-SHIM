import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Pet } from "../ui/Pet";
import { useApp } from "../data/AppContext";
import { hasPlan } from "../domain/four-day-plan";
import { Exercise, Routine, id, numberLabel } from "../domain/types";
import {
  lastPerformance,
  suggestProgression,
  validateExercise,
} from "../domain/training";
import {
  Button,
  Card,
  Confirm,
  Field,
  Heading,
  Icon,
  IconButton,
  NumberField,
  Sheet,
  shared,
  T,
} from "../ui/components";
import { colors as c, fonts as f } from "../ui/theme";
import { cloneData } from "../domain/clone";
import { confirmedEquipment } from "../domain/gym";
import { loadLabel, equipmentGuidance } from "../domain/equipment-training";

export function RoutinesScreen({
  onStart,
}: {
  onStart: (routine?: Routine) => void;
}) {
  const { state, profile, activeSession, saveRoutine, deleteRoutine, addFourDayPlan } =
    useApp();
  const routines = state.routines.filter((r) => r.profileId === profile.id);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editing, setEditing] = useState<Routine | null>(null);
  const [deleting, setDeleting] = useState<Routine | null>(null);
  const [error, setError] = useState("");
  function edit(routine?: Routine) {
    setError("");
    setEditing(
      routine
        ? { ...routine, exercises: routine.exercises.map((e) => ({ ...e })) }
        : {
            id: id(),
            profileId: profile.id,
            name: "",
            focus: "",
            exercises: [],
          },
    );
  }
  function patchExercise(index: number, patch: Partial<Exercise>) {
    setEditing(
      (current) =>
        current && {
          ...current,
          exercises: current.exercises.map((item, i) =>
            i === index ? { ...item, ...patch } : item,
          ),
        },
    );
  }
  function addExercise() {
    setEditing(
      (current) =>
        current && {
          ...current,
          exercises: [
            ...current.exercises,
            {
              id: id(),
              name: "",
              sets: 3,
              minReps: 8,
              maxReps: 12,
              initialWeight: 0,
              increment: 2.5,
              targetRir: 2,
              restSeconds: 90,
              notes: "",
            },
          ],
        },
    );
  }
  function save() {
    if (!editing) return;
    if (!editing.name.trim()) {
      setError("Poné un nombre a tu rutina.");
      return;
    }
    if (!editing.exercises.length) {
      setError("Agregá al menos un ejercicio.");
      return;
    }
    for (const [i, exercise] of editing.exercises.entries()) {
      const message = validateExercise(exercise);
      if (message) {
        setError(`Ejercicio ${i + 1}: ${message}`);
        return;
      }
    }
    saveRoutine({
      ...editing,
      name: editing.name.trim(),
      exercises: editing.exercises.map((e) => ({ ...e, name: e.name.trim() })),
    });
    setEditing(null);
  }
  return (
    <View style={shared.page}>
      <Heading right={<IconButton icon="add-circle-outline" label="Crear rutina" onPress={() => edit()} />}>
        Mis rutinas
      </Heading>
      {!hasPlan(state) && (
        <Card>
          <T style={shared.title}>Plan A/B · 4 días</T>
          <T muted>Agrega los días que falten y fija una meta de 4 sesiones semanales.</T>
          <Button variant="secondary" onPress={addFourDayPlan}>Agregar plan A/B</Button>
        </Card>
      )}
      {routines.map((routine, ri) => (
        <Card key={routine.id} style={{ gap: 10 }}>
          <View style={shared.between}>
            <Pressable
              style={{ flex: 1, gap: 4 }}
              accessibilityRole="button"
              accessibilityLabel={routine.name}
              accessibilityState={{ expanded: expanded === routine.id }}
              onPress={() => setExpanded(expanded === routine.id ? null : routine.id)}
            >
              <T style={s.routineTitle}>{routine.name}</T>
              <T muted style={{ fontSize: 14 }}>
                {routine.exercises.length} ejercicios · {routine.exercises.reduce((n, e) => n + e.sets, 0)} series
              </T>
            </Pressable>
            <Pet size={76} mood={ri % 2 ? "drink" : "train"} />
          </View>
          <View style={shared.row}>
            {!activeSession && (
              <Button icon="play" onPress={() => onStart(routine)}
                accessibilityLabel={"Empezar " + routine.name} style={{ flex: 1 }}>
                Empezar
              </Button>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Ejercicios de " + routine.name}
              accessibilityState={{ expanded: expanded === routine.id }}
              onPress={() => setExpanded(expanded === routine.id ? null : routine.id)}
              style={[s.detailsButton, ri % 2 === 1 && { backgroundColor: c.roseSoft }]}
            >
              <T style={{ fontSize: 14, fontFamily: f.rounded, color: ri % 2 ? c.roseInk : c.green }}>
                {expanded === routine.id ? "Ocultar" : "Ejercicios"}
              </T>
              <Icon name={expanded === routine.id ? "chevron-up" : "chevron-down"} size={16} color={ri % 2 ? c.roseInk : c.green} />
            </Pressable>
          </View>
          {expanded === routine.id && (
            <View>
              <View style={[shared.between, { paddingTop: 6 }]}>
                <T muted style={{ flex: 1, fontSize: 13 }}>{routine.focus || routine.name}</T>
                <IconButton icon="create-outline" label={"Editar " + routine.name} onPress={() => edit(routine)} />
                <IconButton icon="trash-outline" label={"Eliminar " + routine.name} danger onPress={() => setDeleting(routine)} />
              </View>
              {routine.exercises.map((exercise, i) => {
                const suggestion = suggestProgression(
                  exercise,
                  lastPerformance(state.sessions, profile.id, exercise),
                );
                return (
                  <View
                    key={exercise.id}
                    style={[
                      s.exerciseRow,
                      i < routine.exercises.length - 1 && {
                        borderBottomWidth: 1,
                        borderColor: c.border,
                      },
                    ]}
                  >
                    <View style={[s.exerciseIndex, ri % 2 === 1 && { backgroundColor: c.roseSoft }]}>
                      <T
                        style={{
                          fontFamily: f.bold,
                          fontSize: 12,
                          color: c.muted,
                        }}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </T>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T style={{ fontFamily: f.bold, fontSize: 15 }}>{exercise.name}</T>
                      <T muted style={{ fontSize: 12 }}>
                        {exercise.sets} × {exercise.holdSeconds
                          ? exercise.holdSeconds.join("–") + " s"
                          : `${exercise.minReps}–${exercise.maxReps} reps`} · {exercise.restSeconds} s de descanso
                      </T>
                    </View>
                    {!exercise.holdSeconds && suggestion.weight > 0 && <T style={{ fontFamily: f.bold, fontSize: 13 }}>
                      {numberLabel(suggestion.weight)}{" "}
                      <T muted style={{ fontSize: 10 }}>
                        {loadLabel(exercise)}
                      </T>
                    </T>}
                  </View>
                );
              })}
            </View>
          )}
          {routine.sample && (
            <T muted style={{ fontSize: 10 }}>
              Rutina de ejemplo · adaptala a tu plan.
            </T>
          )}
        </Card>
      ))}
      <Sheet
        visible={!!editing}
        title={
          routines.some((r) => r.id === editing?.id)
            ? "Editar rutina"
            : "Tu nueva rutina"
        }
        onClose={() => setEditing(null)}
        footer={
          <Button onPress={save} icon="checkmark">
            Guardar rutina
          </Button>
        }
      >
        {editing && (
          <>
            <Field
              label="Nombre de la rutina"
              value={editing.name}
              onChangeText={(name) => setEditing({ ...editing, name })}
              placeholder="Por ejemplo: Torso A"
              maxLength={100}
            />
            <Field
              label="Enfoque (opcional)"
              value={editing.focus}
              onChangeText={(focus) => setEditing({ ...editing, focus })}
              placeholder="Pecho, espalda y hombros"
              maxLength={200}
            />
            {editing.exercises.map((exercise, i) => (
              <View key={exercise.id} style={s.editExercise}>
                <View style={shared.between}>
                  <T style={shared.title}>Ejercicio {i + 1}</T>
                  <View style={shared.row}>
                    {i > 0 && (
                      <IconButton
                        icon="arrow-up"
                        label={`Subir ejercicio ${i + 1}`}
                        onPress={() => {
                          const items = [...editing.exercises];
                          [items[i - 1], items[i]] = [items[i], items[i - 1]];
                          setEditing({ ...editing, exercises: items });
                        }}
                      />
                    )}
                    <IconButton
                      icon="trash-outline"
                      danger
                      label={`Quitar ejercicio ${i + 1}`}
                      onPress={() =>
                        setEditing({
                          ...editing,
                          exercises: editing.exercises.filter(
                            (_, j) => j !== i,
                          ),
                        })
                      }
                    />
                  </View>
                </View>
                <Field
                  label="Ejercicio"
                  value={exercise.name}
                  onChangeText={(name) => patchExercise(i, { name })}
                  placeholder="Por ejemplo: Press de banca"
                  maxLength={150}
                />
                {!exercise.holdSeconds && <>
                <T muted>
                  {loadLabel(exercise)}. {equipmentGuidance(exercise)}
                </T>
                <Button
                  variant="ghost"
                  onPress={() => patchExercise(i, { equipment: undefined })}
                >
                  Sin equipo vinculado · kg
                </Button>
                {confirmedEquipment(profile.gym).map((e) => (
                  <Button
                    key={e.id}
                    variant={
                      exercise.equipment?.snapshot.id === e.id
                        ? "primary"
                        : "secondary"
                    }
                    onPress={() =>
                      patchExercise(i, {
                        equipment: {
                          gymId: profile.gym!.id,
                          snapshot: cloneData(e),
                        },
                        initialWeight: 0,
                        ...(e.load.increment
                          ? { increment: e.load.increment }
                          : {}),
                      })
                    }
                  >
                    {e.name} · {e.load.unit}
                  </Button>
                ))}
                </>}
                <View style={shared.row}>
                  <NumberField
                    label="Series"
                    value={exercise.sets}
                    onChange={(sets) => patchExercise(i, { sets })}
                    min={1}
                    max={12}
                    integer
                  />
                  {exercise.holdSeconds ? <T muted>{exercise.holdSeconds.join("–")} segundos por serie</T> : <>
                  <NumberField
                    label="Reps mín."
                    value={exercise.minReps}
                    onChange={(minReps) => patchExercise(i, { minReps })}
                    min={1}
                    max={100}
                    integer
                  />
                  <NumberField
                    label="Reps máx."
                    value={exercise.maxReps}
                    onChange={(maxReps) => patchExercise(i, { maxReps })}
                    min={1}
                    max={100}
                    integer
                  />
                  </>}
                </View>
                {!exercise.holdSeconds && <View style={shared.row}>
                  <NumberField
                    label={`Carga inicial · ${loadLabel(exercise)}`}
                    value={exercise.initialWeight}
                    onChange={(initialWeight) =>
                      patchExercise(i, { initialWeight })
                    }
                  />
                  <NumberField
                    label={`Incremento · ${loadLabel(exercise)}`}
                    value={exercise.increment}
                    onChange={(increment) => patchExercise(i, { increment })}
                    min={0.01}
                    max={100}
                  />
                </View>}
                <View style={shared.row}>
                  <NumberField
                    label="Descanso · segundos"
                    value={exercise.restSeconds}
                    onChange={(restSeconds) =>
                      patchExercise(i, { restSeconds })
                    }
                    max={1800}
                    integer
                  />
                  {!exercise.holdSeconds && <NumberField
                    label="Reserva objetivo · RIR"
                    value={exercise.targetRir}
                    onChange={(targetRir) => patchExercise(i, { targetRir })}
                    max={10}
                    integer
                  />}
                </View>
                {!exercise.holdSeconds && <T style={shared.helper}>
                  RIR: cuántas repeticiones más sentís que podrías hacer al
                  terminar una serie. Es una condición para sugerir una subida
                  de carga.
                </T>}
                <Field
                  label="Notas (opcional)"
                  value={exercise.notes}
                  onChangeText={(notes) => patchExercise(i, { notes })}
                  multiline
                  placeholder="Técnica, equipo o peso por mancuerna…"
                  maxLength={3000}
                />
              </View>
            ))}
            <Button
              variant="secondary"
              icon="add"
              onPress={addExercise}
              disabled={editing.exercises.length >= 30}
            >
              Agregar ejercicio
            </Button>
            {!!error && (
              <T accessibilityRole="alert" style={shared.error}>
                {error}
              </T>
            )}
          </>
        )}
      </Sheet>
      <Confirm
        visible={!!deleting}
        title={`¿Eliminar ${deleting?.name ?? "rutina"}?`}
        detail="Tu historial de entrenamientos se conserva."
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteRoutine(deleting.id);
          setDeleting(null);
        }}
      />
    </View>
  );
}
const s = StyleSheet.create({
  detailsButton: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 28,
    backgroundColor: c.greenSoft,
  },
  routineTitle: {
    fontFamily: f.display,
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.5,
  },
  exerciseRow: {
    paddingVertical: 13,
    gap: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  exerciseIndex: {
    backgroundColor: c.greenPale,
    borderRadius: 17,
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  editExercise: {
    backgroundColor: c.greenPale,
    borderRadius: 18,
    padding: 15,
    gap: 13,
  },
});
