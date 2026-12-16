import React from "react";
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useApp } from "../data/AppContext";
import { hasPlan, isRestDay, nextRoutine } from "../domain/four-day-plan";
import { localDateKey, numberLabel } from "../domain/types";
import { completedSets, thisWeekSessions } from "../domain/training";
import { nutritionTotals } from "../domain/meals";
import {
  Button,
  Card,
  Empty,
  Icon,
  Meter,
  SectionTitle,
  shared,
  T,
} from "../ui/components";
import { Pet } from "../ui/Pet";
import { colors as c, fonts as f } from "../ui/theme";

export type Destination =
  "home" | "routines" | "meals" | "progress" | "mimo" | "workout" | "food-chat";

export function HomeScreen({
  navigate,
  onProfile,
}: {
  navigate: (page: Destination) => void;
  onProfile: () => void;
}) {
  const { state, profile, activeSession, begin } = useApp();
  const { width } = useWindowDimensions();
  const wide = width >= 1100;
  const compact = width < 600;
  const petSize = compact ? Math.min(174, width * 0.43) : wide ? 226 : 198;
  const routine = nextRoutine(state);
  const resting = !activeSession && hasPlan(state) && isRestDay();
  const weekly = thisWeekSessions(state.sessions, profile.id);
  const today = localDateKey();
  const meals = state.meals.filter(
    (m) => m.profileId === profile.id && m.date === today,
  );
  const totals = nutritionTotals(meals);
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Buen día" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  return (
    <View style={shared.page}>
      <View style={[s.hero, !compact && s.largeHero]}>
        <Image
          accessible={false}
          source={require("../../assets/pradera.jpg")}
          resizeMode="stretch"
          style={[s.meadow, compact && { width: "132%" }]}
        />
        <View style={{ width: compact ? "54%" : "55%", gap: compact ? 10 : 14 }}>
          <T numberOfLines={1} style={s.greeting}>
            {profile.name === "Tu perfil" ? greeting : greeting + ", " + profile.name}
          </T>
          <T
            accessibilityRole="header"
            style={[s.heroTitle, !compact && { fontSize: 40, lineHeight: 43 }]}
          >
            {resting ? "Día de\ndescanso" : "Un paso\na la vez."}
          </T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Consultar a mi coach"
            onPress={() => navigate("mimo")}
            style={({ pressed }) => [s.heroLink, pressed && { opacity: 0.78 }]}
          >
            <Icon name="chatbubble-ellipses" size={16} color={c.roseInk} />
            <T style={s.coachLabel}>Hablar con Copito</T>
          </Pressable>
        </View>
        <View style={[s.petSpace, { right: compact ? "1%" : "12%" }]}>
          <Pet size={petSize} mood={resting ? "rest" : activeSession ? "train" : "happy"} onPress={() => navigate("mimo")} />
        </View>
      </View>
      <View style={[s.columns, wide && { flexDirection: "row" }]}>
        <View style={{ flex: wide ? 1.3 : undefined, gap: 4 }}>
          <SectionTitle
            action="Mis rutinas"
            onAction={() => navigate("routines")}
          >
            {activeSession ? "En curso" : "Próxima sesión"}
          </SectionTitle>
          {routine || activeSession ? (
            <Card style={{ gap: 12 }}>
              <T style={s.cardTitle}>{activeSession?.routineName ?? routine?.name}</T>
              <T muted style={{ fontSize: 14 }}>
                {activeSession
                  ? completedSets(activeSession) + " de " +
                    activeSession.exercises.reduce((n, e) => n + e.sets.length, 0) + " series"
                  : routine && routine.exercises.length + " ejercicios · " +
                    routine.exercises.reduce((n, e) => n + e.sets, 0) + " series"}
              </T>
              <Button
                icon="play"
                onPress={() => {
                  if (!activeSession && routine) begin(routine);
                  navigate("workout");
                }}
              >
                {activeSession ? "Continuar" : resting ? "Entrenar igual" : "Empezar"}
              </Button>
            </Card>
          ) : (
            <Card>
              <Empty
                icon="barbell-outline"
                title="Tu rutina empieza acá"
                detail="Agregá tus ejercicios y elegí cómo querés progresar."
                action="Crear mi primera rutina"
                onAction={() => navigate("routines")}
              />
            </Card>
          )}
        </View>
        <View style={{ flex: wide ? 1 : undefined, gap: 4 }}>
          <SectionTitle
            action="Historial"
            onAction={() => navigate("progress")}
          >
            Tu semana
          </SectionTitle>
          <Card style={{ flex: wide ? 1 : undefined, justifyContent: "space-between", gap: 14 }}>
            <View style={shared.between}>
              <T>
                <T style={s.weekNumber}>{weekly.length}</T>
                <T muted> / {profile.weeklyTarget} sesiones</T>
              </T>
              <Icon name="sunny-outline" color={c.green} size={23} />
            </View>
            <View style={s.week}>
              {["L", "M", "M", "J", "V", "S", "D"].map((day, i) => {
                const date = new Date(weekStart);
                date.setDate(date.getDate() + i);
                const key = localDateKey(date);
                const done = weekly.some(
                  (session) =>
                    localDateKey(new Date(session.finishedAt!)) === key,
                );
                return (
                  <View
                    key={i}
                    accessibilityLabel={`${date.toLocaleDateString("es-UY", { weekday: "long" })}${done ? ": entrenamiento completado" : key === today ? ": hoy" : ""}`}
                    style={s.day}
                  >
                    <T muted style={{ fontSize: 12 }}>
                      {day}
                    </T>
                    <View
                      style={[
                        s.dayDot,
                        done && { backgroundColor: c.green },
                        key === today &&
                          !done && { borderWidth: 1.5, borderColor: c.pink, backgroundColor: c.roseSoft },
                      ]}
                    >
                      {done ? (
                        <Icon name="checkmark" size={14} color={c.paper} />
                      ) : (
                        <T
                          style={{
                            fontSize: 12,
                            color: key === today ? c.roseInk : c.muted,
                          }}
                        >
                          {date.getDate()}
                        </T>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Ver comidas de hoy" onPress={() => navigate("meals")}>
        <Card style={s.foodCard}>
          <Pet size={60} mood="food" />
          <View style={{ flex: 1, gap: 4 }}>
            <T style={{ fontFamily: f.rounded, fontSize: 18 }}>Comidas de hoy</T>
            <T muted style={{ fontSize: 13 }}>
              {meals.length
                ? numberLabel(totals.calories, 0) + " kcal · " + numberLabel(totals.protein, 0) + " g de proteína"
                : "Registrar comida"}
            </T>
            {profile.nutritionTargets.calories > 0 && (
              <Meter label="Calorías registradas" value={totals.calories} target={profile.nutritionTargets.calories} />
            )}
          </View>
          <Icon name="chevron-forward" color={c.green} />
        </Card>
      </Pressable>
      {state.sessions.some(
        (session) => session.profileId === profile.id && session.sample,
      ) && (
        <View
          style={[shared.row, { justifyContent: "center", flexWrap: "wrap" }]}
        >
          <Icon name="leaf-outline" size={13} color={c.muted} />
          <T muted style={{ fontSize: 12 }}>
            Estás explorando con datos de ejemplo.
          </T>
          <Pressable
            accessibilityRole="button"
            onPress={onProfile}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <T style={{ color: c.green, fontSize: 12, fontFamily: f.bold }}>
              Hacerlo mío →
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  hero: {
    position: "relative",
    backgroundColor: c.greenSoft,
    borderRadius: 28,
    paddingLeft: 20,
    paddingVertical: 20,
    minHeight: 205,
    justifyContent: "center",
    overflow: "hidden",
  },
  largeHero: { paddingLeft: 36, minHeight: 260, borderRadius: 34 },
  meadow: { position: "absolute", right: 0, top: 0, height: "100%", width: "100%" },
  greeting: { fontFamily: f.bold, fontSize: 14, color: c.greenDark },
  heroTitle: {
    fontFamily: f.display,
    fontSize: 32,
    lineHeight: 34,
    letterSpacing: -0.9,
    color: c.greenDark,
  },
  heroLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    minHeight: 44,
    paddingHorizontal: 13,
    paddingVertical: 6,
    backgroundColor: c.paper,
    borderRadius: 24,
    alignSelf: "flex-start",
  },
  coachLabel: { fontFamily: f.rounded, fontSize: 13, color: c.ink, flexShrink: 1, lineHeight: 17 },
  petSpace: { position: "absolute", bottom: "4%" },
  columns: { gap: 18 },
  cardTitle: {
    fontFamily: f.display,
    fontSize: 23,
    lineHeight: 28,
    letterSpacing: -0.5,
  },
  weekNumber: { fontFamily: f.display, fontSize: 31, lineHeight: 38 },
  week: { flexDirection: "row", justifyContent: "space-between", gap: 2 },
  day: { alignItems: "center", gap: 6 },
  dayDot: {
    width: 29,
    height: 29,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.greenPale,
  },
  foodCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    padding: 18,
  },
});
