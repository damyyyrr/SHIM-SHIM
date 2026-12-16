import React, { useEffect, useState } from "react";
import { loadLabel, equipmentGuidance } from "../domain/equipment-training";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { useApp } from "../data/AppContext";
import { Session, numberLabel } from "../domain/types";
import {
  completedSets,
  lastPerformance,
  sessionVolume,
  suggestProgression,
} from "../domain/training";
import {
  Badge,
  Button,
  Card,
  Confirm,
  Empty,
  Icon,
  IconButton,
  Meter,
  NumberField,
  Sheet,
  shared,
  T,
} from "../ui/components";
import { colors as c, fonts as f } from "../ui/theme";
import { Pet } from "../ui/Pet";

export function WorkoutScreen({
  scrollToTop,
  onBack,
  onProgress,
}: {
  scrollToTop: () => void;
  onBack: () => void;
  onProgress: () => void;
}) {
  const {
    activeSession: session,
    profile,
    state,
    updateSet,
    setTechnique,
    setRest,
    finish,
    discard,
  } = useApp();
  const [index, setIndex] = useState(0);
  const [choosing, setChoosing] = useState(false);
  const [details, setDetails] = useState(false);
  function goToExercise(next: number) {
    setIndex(next);
    setChoosing(false);
    setDetails(false);
    scrollToTop();
  }
  const [rirSet, setRirSet] = useState<number | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [finished, setFinished] = useState<Session | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const firstOpen = session?.exercises.findIndex(e => e.sets.some(set => !set.done)) ?? 0;
    goToExercise(Math.max(0, firstOpen));
  }, [session?.id]);
  function finishWorkout() {
    const saved = finish();
    if (saved) {
      setFinished(saved);
      scrollToTop();
    }
    setConfirmFinish(false);
  }

  if (finished) {
    const minutes = Math.max(
      1,
      Math.round(
        (Date.parse(finished.finishedAt!) - Date.parse(finished.startedAt)) /
          60000,
      ),
    );
    return (
      <View style={shared.page}>
        <View style={{ alignItems: "center", paddingTop: 15, gap: 14 }}>
          <Pet size={165} mood="celebrate" interactive />
          <T accessibilityRole="header" style={shared.title}>¡Sesión guardada!</T>
        </View>
        <Card>
          <T style={shared.title}>{finished.routineName}</T>
          <View style={s.summary}>
            <View style={s.summaryItem}>
              <T style={s.summaryValue}>{completedSets(finished)}</T>
              <T muted style={{ fontSize: 11 }}>
                series
              </T>
            </View>
            <View style={s.summaryItem}>
              <T style={s.summaryValue}>{minutes}</T>
              <T muted style={{ fontSize: 11 }}>
                minutos
              </T>
            </View>
            <View style={s.summaryItem}>
              <T style={s.summaryValue}>
                {numberLabel(sessionVolume(finished), 0)}
              </T>
              <T muted style={{ fontSize: 11 }}>
                kg totales
              </T>
            </View>
          </View>
        </Card>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showNext }}
          onPress={() => setShowNext(!showNext)}
          style={[shared.between, { minHeight: 44 }]}
        >
          <T style={{ fontFamily: f.rounded }}>Para la próxima sesión</T>
          <Icon name={showNext ? "chevron-up" : "chevron-down"} color={c.green} />
        </Pressable>
        {showNext && finished.exercises
          .filter((e) => e.sets.some((set) => set.done))
          .map((item) => {
            const next = suggestProgression(item.exercise, item);
            return (
              <Card key={item.exercise.id}>
                <View style={shared.between}>
                  <T style={{ fontFamily: f.bold, flex: 1 }}>
                    {item.exercise.name}
                  </T>
                  <Badge
                    icon={next.status === "increase" ? "trending-up" : "repeat"}
                  >
                    {next.status === "increase"
                      ? "Subir carga"
                      : "Mantener"}
                  </Badge>
                </View>
                <T style={s.nextLoad}>
                  {item.exercise.holdSeconds
                    ? item.sets.filter(s => s.done).map(s => s.seconds).join(" / ") + " s"
                    : `${numberLabel(next.weight)} ${loadLabel(item.exercise)} · ${next.reps.join(" / ")} reps`}
                </T>
                <T muted style={{ fontSize: 12 }}>
                  {next.reason}
                </T>
              </Card>
            );
          })}
        <Button icon="stats-chart-outline" onPress={onProgress}>
          Ver mi progreso
        </Button>
        <Button variant="ghost" onPress={onBack}>
          Volver al inicio
        </Button>
      </View>
    );
  }
  if (!session)
    return (
      <Empty
        icon="barbell-outline"
        title="Todo listo para empezar"
        detail="Elegí una rutina y registrá tu próxima sesión."
        action="Volver a Hoy"
        onAction={onBack}
      />
    );
  const item = session.exercises[Math.min(index, session.exercises.length - 1)];
  const hold = item.exercise.holdSeconds;
  const previous = lastPerformance(state.sessions, profile.id, item.exercise);
  const suggestion = suggestProgression(item.exercise, previous);
  const doneCount = completedSets(session);
  const totalSets = session.exercises.reduce(
    (sum, e) => sum + e.sets.length,
    0,
  );
  const remaining = Math.max(
    0,
    Math.ceil(((session.restEndsAt ?? 0) - now) / 1000),
  );
  const timerText = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
  function toggleSet(si: number) {
    const done = !item.sets[si].done;
    updateSet(index, si, { done });
    if (done && item.exercise.restSeconds > 0)
      setRest(Date.now() + item.exercise.restSeconds * 1000);
  }
  return (
    <View style={shared.page}>
      <View style={{ gap: 6 }}>
        <View style={shared.between}>
          <IconButton icon="chevron-back" label="Volver a Hoy" onPress={onBack} />
          <T numberOfLines={2} style={{ flex: 1, fontFamily: f.rounded }}>{session.routineName}</T>
          <T muted style={{ fontSize: 13 }}>{doneCount}/{totalSets} series</T>
        </View>
        <Meter
          label="Series completadas"
          value={doneCount}
          target={totalSets}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Elegir ejercicio"
        onPress={() => setChoosing(true)}
        style={[shared.between, { minHeight: 44 }]}
      >
        <View style={[shared.row, { flex: 1 }]}>
          <Icon name="list" color={c.green} />
          <T style={{ color: c.green, fontFamily: f.bold }}>Ejercicio {index + 1} de {session.exercises.length}</T>
          <Icon name="chevron-down" size={16} color={c.green} />
        </View>
        <Pet size={58} mood={remaining > 0 ? "drink" : "train"} completed={doneCount} />
      </Pressable>
      <Sheet visible={choosing} title="Ejercicios" onClose={() => setChoosing(false)}>
        {session.exercises.map((exercise, i) => (
          <Pressable
            key={exercise.exercise.id}
            accessibilityRole="button"
            accessibilityState={{ selected: i === index }}
            onPress={() => goToExercise(i)}
            style={[s.exerciseTab, i === index && { backgroundColor: c.greenSoft }]}
          >
            <T style={{ flex: 1, fontFamily: f.bold }}>{i + 1}. {exercise.exercise.name}</T>
            <T muted>{exercise.sets.filter(set => set.done).length}/{exercise.sets.length}</T>
          </Pressable>
        ))}
      </Sheet>
      <Card style={{ gap: 8, paddingHorizontal: 14 }}>
        <View style={shared.between}>
          <T accessibilityRole="header" style={{ fontFamily: f.display, fontSize: 22, lineHeight: 27, flex: 1 }}>
            {item.exercise.name}
          </T>
          <Badge>
            {hold ? hold.join("–") + " s" : item.exercise.minReps + "–" + item.exercise.maxReps + " reps"}
          </Badge>
        </View>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: details }}
          onPress={() => setDetails(!details)} style={[shared.row, { minHeight: 44 }]}>
          <T style={{ color: c.green, fontFamily: f.bold, fontSize: 14 }}>Notas y sugerencias</T>
          <Icon name={details ? "chevron-up" : "chevron-down"} size={16} color={c.green} />
        </Pressable>
        {details && <>
        <View style={s.previous}>
          <Icon name="time-outline" size={16} color={c.muted} />
          <T muted style={{ fontSize: 12, flex: 1 }}>
            {previous && hold
              ? "Última vez: " + previous.sets.filter(s => s.done).map(s => s.seconds).join(" / ") + " s"
              : previous
              ? `Última vez: ${numberLabel(previous.sets.find((set) => set.done)!.weight)} ${loadLabel(item.exercise)} · ${previous.sets
                  .filter((set) => set.done)
                  .map((set) => set.reps)
                  .join(" / ")} reps`
              : "Tu primera sesión en este ejercicio."}
          </T>
        </View>
        <View style={s.prescription}>
          <View style={shared.row}>
            <Icon name="trending-up-outline" size={18} color={c.green} />
            <T style={{ fontFamily: f.bold, fontSize: 13 }}>
              Hoy: {hold ? `${item.sets.length} × ${hold.join("–")} s` :
                `${numberLabel(suggestion.weight)} ${loadLabel(item.exercise)} · ${suggestion.reps.join(" / ")}`}
            </T>
          </View>
          <T style={{ fontSize: 12, lineHeight: 18, color: c.green }}>
            {suggestion.reason}
          </T>
        </View>
        {item.exercise.equipment && (
          <T muted style={{ fontSize: 12 }}>
            {equipmentGuidance(item.exercise)}
          </T>
        )}
        {item.exercise.notes ? (
          <T muted style={{ fontSize: 12 }}>
            {item.exercise.notes}
          </T>
        ) : null}
        </>}
        {item.sets.map((set, si) => (
          <View
            key={set.id}
            style={[s.setRow, set.done && { backgroundColor: c.greenPale }]}
          >
            <View style={{ width: 22, alignItems: "center", paddingTop: 20 }}>
              <T style={{ color: c.muted, fontFamily: f.bold, fontSize: 12 }}>
                {si + 1}
              </T>
            </View>
            {hold ? <NumberField
              label={`Segundos · serie ${si + 1}`}
              value={set.seconds ?? hold[0]}
              onChange={(seconds) => updateSet(index, si, { seconds, done: false })}
              min={1}
              max={3600}
              integer
            /> : <>
            <NumberField
              label={loadLabel(item.exercise)}
              accessibilityLabel={`${loadLabel(item.exercise)} de la serie ${si + 1}`}
              value={set.weight}
              onChange={(weight) =>
                updateSet(index, si, { weight, done: false })
              }
            />
            <NumberField
              label="Reps"
              accessibilityLabel={`Repeticiones de la serie ${si + 1}`}
              value={set.reps}
              onChange={(reps) => updateSet(index, si, { reps, done: false })}
              min={1}
              max={100}
              integer
            />
            <View style={{ gap: 6, paddingTop: 0 }}>
              <T style={{ fontSize: 11, color: c.muted }}>RIR</T>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Esfuerzo de la serie ${si + 1}: ${set.rir === null ? "sin registrar" : set.rir + " repeticiones en reserva"}`}
                onPress={() => setRirSet(si)}
                style={s.rir}
              >
                <T style={{ fontFamily: f.bold }}>
                  {set.rir === null ? "—" : set.rir}
                </T>
              </Pressable>
            </View>
            </>}
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={`Completar serie ${si + 1}`}
              accessibilityState={{ checked: set.done }}
              onPress={() => toggleSet(si)}
              style={[
                s.completeSet,
                set.done && { backgroundColor: c.green, borderColor: c.green },
              ]}
            >
              <Icon
                name="checkmark"
                color={set.done ? c.paper : c.muted}
                size={20}
              />
            </Pressable>
          </View>
        ))}
        {!hold && <>
        <View style={[shared.between, { paddingTop: 8 }]}>
          <View style={{ flex: 1, gap: 3 }}>
            <T style={{ fontSize: 12, fontFamily: f.medium }}>
              La técnica se sintió cómoda
            </T>
          </View>
          <Switch
            accessibilityLabel="La técnica se sintió cómoda"
            value={item.technique}
            onValueChange={(value) => setTechnique(index, value)}
            trackColor={{ false: c.border, true: c.sage }}
            thumbColor={item.technique ? c.green : c.paper}
          />
        </View>
        <T style={{ fontSize: 11, color: c.muted, lineHeight: 17 }}>
          RIR = repeticiones que te quedaban. Registralo para recibir sugerencias de aumento.
        </T>
        </>}
      </Card>
      {remaining > 0 && (
        <Card style={s.timer}>
          <View style={shared.row}>
            <Icon name="timer-outline" color={c.green} size={26} />
            <View>
              <T style={{ fontSize: 11, color: c.green }}>
                Descanso
              </T>
              <T
                accessibilityLabel={`Descanso: ${remaining} segundos`}
                style={s.time}
              >
                {timerText}
              </T>
            </View>
          </View>
          <View style={shared.row}>
            <Button
              variant="secondary"
              onPress={() =>
                setRest(Math.max(Date.now(), session.restEndsAt ?? 0) + 30_000)
              }
              style={{ paddingHorizontal: 12 }}
            >
              +30 s
            </Button>
            <IconButton
              icon="play-skip-forward-outline"
              label="Terminar descanso"
              onPress={() => setRest(undefined)}
            />
          </View>
        </Card>
      )}
      <View style={shared.row}>
        {index > 0 && (
          <Button
            variant="secondary"
            icon="arrow-back"
            onPress={() => goToExercise(index - 1)}
            style={{ flex: 1 }}
          >
            Anterior
          </Button>
        )}
        {index < session.exercises.length - 1 && (
          <Button
            variant="secondary"
            icon="arrow-forward"
            onPress={() => goToExercise(index + 1)}
            style={{ flex: 1 }}
          >
            Siguiente
          </Button>
        )}
      </View>
      <Button
        icon="checkmark-circle-outline"
        disabled={doneCount === 0}
        onPress={() =>
          doneCount < totalSets ? setConfirmFinish(true) : finishWorkout()
        }
      >
        Finalizar y guardar
      </Button>
      <Button variant="ghost" onPress={() => setDiscarding(true)}>
        Descartar sesión
      </Button>
      <Sheet
        visible={rirSet !== null}
        title="¿Cuántas más podrías hacer?"
        onClose={() => setRirSet(null)}
      >
        <T muted>
          Elegí las repeticiones que sentís que te quedaban al terminar esta
          serie.
        </T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((rir) => (
            <Button
              key={rir}
              variant="secondary"
              onPress={() => {
                if (rirSet !== null) updateSet(index, rirSet, { rir });
                setRirSet(null);
              }}
              style={{ minWidth: 62 }}
            >
              {rir} RIR
            </Button>
          ))}
        </View>
        <Button
          variant="ghost"
          onPress={() => {
            if (rirSet !== null) updateSet(index, rirSet, { rir: null });
            setRirSet(null);
          }}
        >
          Dejar sin registrar
        </Button>
      </Sheet>
      <Confirm
        visible={discarding}
        title="¿Descartar la sesión?"
        detail="Se eliminarán las series de esta sesión en curso. Tu historial anterior se conserva."
        onClose={() => setDiscarding(false)}
        onConfirm={() => {
          discard();
          setDiscarding(false);
          onBack();
        }}
        confirmLabel="Descartar"
      />
      <Sheet
        visible={confirmFinish}
        title="¿Guardamos hasta acá?"
        onClose={() => setConfirmFinish(false)}
      >
        <T muted>
          Registraste {doneCount} de {totalSets} series. Guardaremos las que
          completaste; las demás no suman al volumen ni permiten una subida de
          carga.
        </T>
        <Button onPress={finishWorkout} icon="checkmark">
          Guardar sesión parcial
        </Button>
        <Button variant="ghost" onPress={() => setConfirmFinish(false)}>
          Seguir entrenando
        </Button>
      </Sheet>
    </View>
  );
}
const s = StyleSheet.create({
  exerciseTab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.paper,
  },
  previous: { flexDirection: "row", alignItems: "center", gap: 7 },
  prescription: {
    backgroundColor: c.greenSoft,
    padding: 14,
    borderRadius: 15,
    gap: 7,
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginHorizontal: -9,
    padding: 7,
    borderRadius: 13,
  },
  rir: {
    width: 41,
    minHeight: 46,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.paper,
  },
  completeSet: {
    width: 40,
    height: 46,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  timer: {
    flexWrap: "wrap",
    backgroundColor: c.greenSoft,
    borderColor: "transparent",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  time: {
    fontFamily: f.display,
    fontSize: 28,
    lineHeight: 34,
    color: c.green,
    fontVariant: ["tabular-nums"],
  },
  summary: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  summaryItem: { flex: 1, minWidth: 62, gap: 2 },
  summaryValue: { fontFamily: f.display, fontSize: 24, lineHeight: 30 },
  nextLoad: { fontFamily: f.display, fontSize: 23, lineHeight: 31 },
});
