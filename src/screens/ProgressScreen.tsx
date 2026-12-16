import { Pet } from '../ui/Pet';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { exerciseProgress, trainingHistory } from '../domain/progress';
import { useApp } from '../data/AppContext';
import { Session, numberLabel } from '../domain/types';
import { completedSets, sessionVolume } from '../domain/training';
import {
  Card,
  Heading,
  Icon,
  SectionTitle,
  Sheet,
  shared,
  T,
} from '../ui/components';
import { colors as c, fonts as f } from '../ui/theme';

const metrics = [
  { key: 'weight', label: 'Peso', title: 'Peso máximo', unit: 'kg' },
  { key: 'reps', label: 'Reps.', title: 'Repeticiones totales', unit: 'reps' },
  { key: 'volume', label: 'Volumen', title: 'Volumen total', unit: 'kg' },
] as const;
type Metric = (typeof metrics)[number];

function ProgressChart({ points, metric }: {
  points: ReturnType<typeof exerciseProgress>;
  metric: Metric;
}) {
  const [width, setWidth] = useState(500);
  const values = points.map(p => p[metric.key]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const step = Math.max(1, Math.ceil((high - low) / 6));
  const minValue = Math.max(0, low - step);
  const maxValue = high + step;
  const left = Math.max(36, numberLabel(maxValue).length * 8 + 10),
    right = width - 16,
    top = 22,
    bottom = 150;
  const x = (i: number) => points.length === 1
    ? (left + right) / 2
    : left + (i / (points.length - 1)) * (right - left);
  const y = (weight: number) =>
    bottom - ((weight - minValue) / (maxValue - minValue)) * (bottom - top);
  const last = points.length - 1;
  const labels = last === 0 ? [0] : last > 1 && right - left > 220
    ? [0, Math.floor(last / 2), last] : [0, last];
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ height: 184 }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${metric.title} por sesión. ${points.map((point) => `${new Date(point.time).toLocaleDateString('es-UY')}: ${numberLabel(point[metric.key])} ${metric.unit}`).join('. ')}`}
    >
      <Svg width="100%" height={184} viewBox={`0 0 ${width} 184`}>
        {Array.from(new Set([minValue, Math.round((minValue + maxValue) / 2), maxValue])).map((value) => (
          <React.Fragment key={value}>
            <Line
              x1={left}
              x2={right}
              y1={y(value)}
              y2={y(value)}
              stroke={c.border}
              strokeWidth={1}
            />
            <SvgText
              x={left - 8}
              y={y(value) + 4}
              textAnchor="end"
              fontSize={12}
              fill={c.muted}
              fontFamily={f.body}
            >
              {numberLabel(value)}
            </SvgText>
          </React.Fragment>
        ))}
        <Polyline
          points={points.map((point, i) => `${x(i)},${y(point[metric.key])}`).join(' ')}
          fill="none"
          stroke={c.green}
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((point, i) => (
          <Circle
            key={`${point.time}-${i}`}
            cx={x(i)}
            cy={y(point[metric.key])}
            r={i === points.length - 1 ? 5 : 3.5}
            fill={c.green}
            stroke={c.paper}
            strokeWidth={2}
          />
        ))}
        {labels.map((index, i) => (
          <SvgText
            key={index}
            x={x(index)}
            y={175}
            textAnchor={
              labels.length > 1 && i === labels.length - 1
                ? 'end'
                : labels.length > 1 && i === 0
                  ? 'start'
                  : 'middle'
            }
            fontSize={12}
            fill={c.muted}
            fontFamily={f.body}
          >
            {new Date(points[index].time).toLocaleDateString('es-UY', { day: 'numeric', month: 'short' })}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}

export function ProgressScreen() {
  const { state } = useApp();
  const { sessions, days, exercises, defaultId } = trainingHistory(state);
  const [selectedId, setSelectedId] = useState<string>();
  const [choosing, setChoosing] = useState(false);
  const [metric, setMetric] = useState<Metric>(metrics[0]);
  const [viewing, setViewing] = useState<Session | null>(null);
  const selected = exercises.find(e => e.id === selectedId) ?? exercises.find(e => e.id === defaultId);
  const points = selected ? exerciseProgress(sessions, selected.id) : [];
  const latest = points[points.length - 1];
  return (
    <View style={shared.page}>
      <Heading>Historial</Heading>
      <View style={s.stats}>
        <Card style={s.stat}>
          <Icon name="barbell-outline" color={c.green} />
          <T style={s.statNumber}>{sessions.length}</T>
          <T muted style={{ fontSize: 13 }}>
            sesiones
          </T>
        </Card>
        <Card style={s.stat}>
          <Icon name="layers-outline" color={c.roseInk} />
          <T style={s.statNumber}>
            {sessions.reduce((sum, session) => sum + completedSets(session), 0)}
          </T>
          <T muted style={{ fontSize: 13 }}>
            series
          </T>
        </Card>
      </View>
      <SectionTitle>Progreso</SectionTitle>
      <Card style={{ gap: 14, padding: 14 }}>
        {selected && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Elegir ejercicio, ${selected.name}`}
            accessibilityState={{ expanded: choosing }}
            onPress={() => setChoosing(true)}
            style={[shared.between, s.picker]}
          >
            <T style={{ fontFamily: f.rounded, fontSize: 17, flex: 1 }}>{selected.name}</T>
            <Icon name="chevron-down" color={c.green} />
          </Pressable>
        )}
        {latest ? (
          <>
            <View style={s.metrics}>
              {metrics.map(option => (
                <Pressable
                  key={option.key}
                  accessibilityRole="button"
                  accessibilityLabel={option.title}
                  accessibilityState={{ selected: metric.key === option.key }}
                  onPress={() => setMetric(option)}
                  style={[s.metric, metric.key === option.key && { backgroundColor: c.green }]}
                >
                  <T style={{ fontSize: 14, fontFamily: f.bold,
                    color: metric.key === option.key ? c.paper : c.greenDark }}>
                    {option.label}
                  </T>
                </Pressable>
              ))}
            </View>
            <View style={[shared.between, { flexWrap: 'wrap' }]}>
              <View>
                <T style={{ fontFamily: f.bold }}>{metric.title}</T>
                <T muted style={{ fontSize: 13 }}>Última sesión</T>
              </View>
              <T style={{ fontFamily: f.display, fontSize: 24 }}>
                {numberLabel(latest[metric.key])} {metric.unit}
              </T>
            </View>
            <ProgressChart points={points} metric={metric} />
          </>
        ) : (
          <View style={{ alignItems: 'center', gap: 8, paddingBottom: 10 }}>
            <Pet size={138} mood="rest" interactive />
            <T muted style={{ textAlign: 'center', fontSize: 15 }}>
              {!selected ? 'Agregá tu rutina A/B en Entrenar.' :
                !sessions.length ? 'Guardá tu primera sesión para ver tu progreso.' :
                'Todavía no registraste series de este ejercicio.'}
            </T>
          </View>
        )}
      </Card>
      <Sheet visible={choosing} title="Elegir ejercicio" onClose={() => setChoosing(false)}>
        {days.map(day => (
          <View key={day.key} style={{ gap: 4 }}>
            <SectionTitle>Día {day.key}</SectionTitle>
            {day.exercises.map(exercise => (
              <Pressable
                key={exercise.id}
                accessibilityRole="button"
                accessibilityState={{ selected: selected?.id === exercise.id }}
                onPress={() => { setSelectedId(exercise.id); setChoosing(false); }}
                style={[shared.between, s.option, selected?.id === exercise.id && { backgroundColor: c.greenSoft }]}
              >
                <T style={{ flex: 1 }}>{exercise.name}</T>
                {selected?.id === exercise.id && <Icon name="checkmark" color={c.green} />}
              </Pressable>
            ))}
          </View>
        ))}
      </Sheet>
      {sessions.length > 0 && (
        <>
          <SectionTitle>Sesiones</SectionTitle>
          {sessions.map((session) => (
            <Pressable
              key={session.id}
              accessibilityRole="button"
              accessibilityLabel={`Ver sesión ${session.routineName} del ${new Date(session.finishedAt!).toLocaleDateString('es-UY')}`}
              onPress={() => setViewing(session)}
            >
              <Card style={s.history}>
                <View style={s.date}>
                  <T style={{ fontFamily: f.display, fontSize: 21 }}>
                    {new Date(session.finishedAt!).getDate()}
                  </T>
                  <T style={{ color: c.muted, fontSize: 10, textTransform: 'uppercase' }}>
                    {new Date(session.finishedAt!).toLocaleDateString('es-UY', { month: 'short' })}
                  </T>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <View
                    style={{ flexDirection: 'row', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}
                  >
                    <T style={{ fontFamily: f.bold }}>{session.routineName}</T>
                  </View>
                  <T muted style={{ fontSize: 13 }}>
                    {completedSets(session)} series · {numberLabel(sessionVolume(session), 0)} kg de
                    volumen
                  </T>
                </View>
                <Icon name="chevron-forward" color={c.muted} size={17} />
              </Card>
            </Pressable>
          ))}
        </>
      )}
      <Sheet
        visible={!!viewing}
        title={viewing?.routineName ?? 'Entrenamiento'}
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <>
            <T muted>
              {new Date(viewing.finishedAt!).toLocaleDateString('es-UY', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </T>
            {viewing.exercises.map((item) => (
              <View
                key={item.exercise.id}
                style={{ gap: 8, borderBottomWidth: 1, borderColor: c.border, paddingBottom: 15 }}
              >
                <T style={{ fontFamily: f.bold }}>{item.exercise.name}</T>
                {item.sets.filter((set) => set.done).length ? (
                  item.sets
                    .filter((set) => set.done)
                    .map((set, i) => (
                      <View key={set.id} style={shared.between}>
                        <T muted style={{ fontSize: 12 }}>
                          Serie {i + 1}
                        </T>
                        <T style={{ fontSize: 13 }}>
                          {set.seconds !== undefined ? `${set.seconds} s` :
                            `${numberLabel(set.weight)} kg × ${set.reps} reps · RIR ${set.rir ?? '—'}`}
                        </T>
                      </View>
                    ))
                ) : (
                  <T muted style={{ fontSize: 12 }}>
                    Sin series completadas.
                  </T>
                )}
              </View>
            ))}
          </>
        )}
      </Sheet>
    </View>
  );
}
const s = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 13 },
  stat: { flex: 1, gap: 5, padding: 20 },
  statNumber: { fontFamily: f.display, fontSize: 34, lineHeight: 42 },
  picker: { backgroundColor: c.greenPale, borderRadius: 15, minHeight: 50, padding: 12 },
  option: { minHeight: 46, padding: 10, borderRadius: 12 },
  metrics: { flexDirection: 'row', padding: 3, borderRadius: 15, backgroundColor: c.greenSoft },
  metric: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12, minHeight: 44 },
  history: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 13 },
  date: { minWidth: 44, alignItems: 'center', gap: 2 },
});
