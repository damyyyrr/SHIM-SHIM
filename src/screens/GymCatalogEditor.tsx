import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { z } from "zod";
import { id, localDateKey } from "../domain/types";
import {
  GymCatalog,
  Equipment,
  createSmartFitCatalog,
  saveEquipment,
  setEquipmentActive,
  confirmedEquipment,
  equipmentKinds,
  loadConventions,
} from "../domain/gym";
import { Badge, Button, Card, Field, Icon, shared, T } from "../ui/components";
import { colors as c, fonts as f } from "../ui/theme";

function Choices<TValue extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<TValue, string>;
  value: TValue;
  onChange: (value: TValue) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <T style={{ fontFamily: f.bold, fontSize: 14 }}>{label}</T>
      <View style={[shared.row, { flexWrap: "wrap", gap: 6 }]}>
        {(Object.entries(options) as [TValue, string][]).map(([key, name]) => (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === key }}
            onPress={() => onChange(key)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 10,
              minHeight: 44,
              borderRadius: 13,
              backgroundColor: value === key ? c.green : c.background,
              borderWidth: 1,
              borderColor: value === key ? c.green : c.border,
            }}
          >
            <T style={{ fontSize: 14, color: value === key ? c.paper : c.ink }}>
              {name}
            </T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export function GymCatalogEditor({
  value,
  onChange,
}: {
  value?: GymCatalog;
  onChange: (value: GymCatalog) => void;
}) {
  const [expanded, setExpanded] = useState(false),
    [editing, setEditing] = useState<Equipment | null>(null),
    [error, setError] = useState("");
  const [minimum, setMinimum] = useState(""),
    [maximum, setMaximum] = useState(""),
    [increment, setIncrement] = useState("");
  const [aliases, setAliases] = useState("");
  function edit(e?: Equipment) {
    setEditing(
      e
        ? {
            ...e,
            load: { ...e.load },
            verification: { ...e.verification },
            aliases: [...e.aliases],
          }
        : {
            id: id(),
            name: "",
            aliases: [],
            kind: "unknown",
            notes: "",
            active: true,
            load: { unit: "unknown", convention: "unknown" },
            verification: {
              status: "proposed",
              source: "user",
              reference: "Descripción del equipo aportada por el usuario",
            },
          },
    );
    setAliases(e?.aliases.join(", ") ?? "");
    setMinimum(e?.load.minimum?.toString() ?? "");
    setMaximum(e?.load.maximum?.toString() ?? "");
    setIncrement(e?.load.increment?.toString() ?? "");
    setError("");
  }
  function save() {
    if (!editing || !value) return;
    const numeric = (text: string) =>
      text.trim() === "" ? undefined : Number(text.trim().replace(",", "."));
    try {
      onChange(
        saveEquipment(value, {
          ...editing,
          aliases: aliases
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
          load: {
            ...editing.load,
            minimum: numeric(minimum),
            maximum: numeric(maximum),
            increment: numeric(increment),
          },
        }),
      );
      setEditing(null);
      setError("");
    } catch (e) {
      setError(
        e instanceof z.ZodError
          ? e.issues
              .map((i) =>
                i.code === "custom"
                  ? i.message
                  : "Completá el nombre y la referencia, y revisá que las cargas sean números válidos.",
              )
              .join(" ")
          : e instanceof Error
            ? e.message
            : "Revisá los datos del equipo.",
      );
    }
  }
  if (!value)
    return (
      <Card style={{ gap: 12 }}>
        <T style={{ fontFamily: f.rounded, fontSize: 22 }}>Tu gimnasio</T>
        <T muted>
          Prepará un catálogo con los equipos que conocés. Las marcas y cargas
          pueden quedar por confirmar.
        </T>
        <Button
          variant="secondary"
          icon="business-outline"
          onPress={() => {
            onChange(createSmartFitCatalog());
            setExpanded(true);
          }}
        >
          Usar Smart Fit Ciudad de la Costa
        </Button>
      </Card>
    );
  return (
    <Card style={{ gap: 14 }}>
      <View style={shared.between}>
        <View style={{ flex: 1, gap: 5 }}>
          <T style={{ fontFamily: f.rounded, fontSize: 21 }}>{value.name}</T>
          <T muted style={{ fontSize: 13 }}>
            {confirmedEquipment(value).length} equipos confirmados ·{" "}
            {
              value.equipment.filter(
                (e) => e.active && e.verification.status === "proposed",
              ).length
            }{" "}
            por confirmar
          </T>
        </View>
        <Icon name="barbell-outline" color={c.green} />
      </View>
      <Button variant="secondary" onPress={() => setExpanded(!expanded)}>
        {expanded ? "Ocultar catálogo" : "Ver y editar equipos"}
      </Button>
      {expanded && (
        <>
          <T muted style={{ fontSize: 14 }}>
            {value.address}
          </T>
          {value.hours.map((h) => (
            <T key={h} muted style={{ fontSize: 13 }}>
              {h}
            </T>
          ))}
          <T muted style={{ fontSize: 12 }}>
            Datos generales de la sede · fuente oficial consultada el{" "}
            {value.source.checkedOn}. No es disponibilidad en vivo.
          </T>
          <View style={shared.rule} />
          {!value.equipment.length && (
            <View style={{ gap: 8 }}>
              <T style={{ fontFamily: f.bold }}>
                El catálogo está listo para completar.
              </T>
              <T muted>
                Agregá el nombre que recordás o los datos de la placa. Una
                identificación por foto puede quedar como propuesta hasta que la
                confirmes.
              </T>
            </View>
          )}
          {value.equipment.map((e) => (
            <View
              key={e.id}
              style={{
                gap: 9,
                padding: 14,
                borderRadius: 15,
                backgroundColor: e.active ? c.background : c.greenSoft,
              }}
            >
              <View style={shared.between}>
                <T style={{ fontFamily: f.bold, flex: 1 }}>{e.name}</T>
                <Badge
                  background={
                    e.verification.status === "confirmed"
                      ? c.greenSoft
                      : c.yellowSoft
                  }
                >
                  {!e.active
                    ? "Retirado"
                    : e.verification.status === "confirmed"
                      ? "Confirmado"
                      : "Por confirmar"}
                </Badge>
              </View>
              <T muted style={{ fontSize: 14 }}>
                {[e.brand, e.model].filter(Boolean).join(" · ") ||
                  "Marca y modelo sin confirmar"}
              </T>
              <T muted style={{ fontSize: 13 }}>
                {equipmentKinds[e.kind]} ·{" "}
                {e.load.unit === "unknown"
                  ? "Unidad sin confirmar"
                  : e.load.unit}{" "}
                · {loadConventions[e.load.convention]}
              </T>
              {e.load.increment !== undefined && (
                <T muted style={{ fontSize: 13 }}>
                  Incremento informado: {e.load.increment} {e.load.unit}
                </T>
              )}
              <T muted style={{ fontSize: 12 }}>
                Fuente: {e.verification.reference}
                {e.verification.checkedOn
                  ? ` · ${e.verification.checkedOn}`
                  : ""}
              </T>
              <View style={[shared.row, { flexWrap: "wrap" }]}>
                <Button variant="ghost" onPress={() => edit(e)}>
                  Editar equipo
                </Button>
                <Button
                  variant="ghost"
                  onPress={() =>
                    onChange(setEquipmentActive(value, e.id, !e.active))
                  }
                >
                  {e.active ? "Marcar retirado" : "Volver a usar"}
                </Button>
              </View>
            </View>
          ))}
          {!editing ? (
            <Button icon="add" onPress={() => edit()}>
              Agregar un equipo
            </Button>
          ) : (
            <View style={{ gap: 16, paddingTop: 12 }}>
              <T style={{ fontFamily: f.rounded, fontSize: 22 }}>
                Ficha del equipo
              </T>
              <Field
                label="Nombre visible o como lo reconocés"
                value={editing.name}
                onChangeText={(name) => setEditing({ ...editing, name })}
                maxLength={150}
                placeholder="Nombre de la placa o descripción"
              />
              <Choices
                label="Tipo de equipo"
                options={equipmentKinds}
                value={editing.kind}
                onChange={(kind) => setEditing({ ...editing, kind })}
              />
              <Field
                label="Otros nombres (separados por comas)"
                value={aliases}
                onChangeText={setAliases}
                maxLength={300}
              />
              <Field
                label="Marca (opcional)"
                value={editing.brand ?? ""}
                onChangeText={(brand) =>
                  setEditing({ ...editing, brand: brand || undefined })
                }
                maxLength={100}
              />
              <Field
                label="Modelo (opcional)"
                value={editing.model ?? ""}
                onChangeText={(model) =>
                  setEditing({ ...editing, model: model || undefined })
                }
                maxLength={150}
              />
              <Field
                label="Movimiento o ejercicio (opcional)"
                value={editing.movement ?? ""}
                onChangeText={(movement) =>
                  setEditing({ ...editing, movement: movement || undefined })
                }
                maxLength={250}
              />
              <Choices
                label="Unidad indicada en el equipo"
                options={{
                  unknown: "Por confirmar",
                  kg: "kg",
                  lb: "lb",
                  plates: "Placas",
                }}
                value={editing.load.unit}
                onChange={(unit) =>
                  setEditing({ ...editing, load: { ...editing.load, unit } })
                }
              />
              <Choices
                label="Cómo anotás la carga"
                options={loadConventions}
                value={editing.load.convention}
                onChange={(convention) =>
                  setEditing({
                    ...editing,
                    load: { ...editing.load, convention },
                  })
                }
              />
              <T muted style={{ fontSize: 14 }}>
                Dejá las cargas vacías si todavía no las conocés.
              </T>
              <Field
                label="Carga mínima (opcional)"
                value={minimum}
                onChangeText={setMinimum}
                keyboardType="decimal-pad"
                maxLength={10}
              />
              <Field
                label="Carga máxima (opcional)"
                value={maximum}
                onChangeText={setMaximum}
                keyboardType="decimal-pad"
                maxLength={10}
              />
              <Field
                label="Incremento entre posiciones (opcional)"
                value={increment}
                onChangeText={setIncrement}
                keyboardType="decimal-pad"
                maxLength={10}
              />
              <Choices
                label="De dónde salen los datos"
                options={{
                  user: "Lo recordás / lo viste",
                  photo: "Foto",
                  manufacturer: "Manual del fabricante",
                  "official-site": "Fuente oficial",
                }}
                value={editing.verification.source}
                onChange={(source) =>
                  setEditing({
                    ...editing,
                    verification: {
                      ...editing.verification,
                      source,
                      status: "proposed",
                      checkedOn: undefined,
                    },
                  })
                }
              />
              <Field
                label="Referencia de la foto, placa, manual o recuerdo"
                value={editing.verification.reference}
                onChangeText={(reference) =>
                  setEditing({
                    ...editing,
                    verification: { ...editing.verification, reference },
                  })
                }
                maxLength={1000}
              />
              <Field
                label="Notas y datos que faltan"
                value={editing.notes}
                onChangeText={(notes) => setEditing({ ...editing, notes })}
                maxLength={1500}
                multiline
              />
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{
                  checked: editing.verification.status === "confirmed",
                }}
                onPress={() => {
                  const confirmed = editing.verification.status !== "confirmed";
                  setEditing({
                    ...editing,
                    verification: {
                      ...editing.verification,
                      status: confirmed ? "confirmed" : "proposed",
                      checkedOn: confirmed ? localDateKey() : undefined,
                    },
                  });
                }}
                style={[shared.row, { minHeight: 48, gap: 12 }]}
              >
                <Icon
                  name={
                    editing.verification.status === "confirmed"
                      ? "checkbox"
                      : "square-outline"
                  }
                  color={c.green}
                />
                <T style={{ flex: 1, fontSize: 14 }}>
                  Confirmé que este equipo y los datos cargados corresponden a
                  esta sede.
                </T>
              </Pressable>
              {!!error && (
                <T accessibilityRole="alert" style={shared.error}>
                  {error}
                </T>
              )}
              <View style={shared.row}>
                <Button icon="checkmark" onPress={save}>
                  Guardar ficha
                </Button>
                <Button
                  variant="ghost"
                  onPress={() => {
                    setEditing(null);
                    setError("");
                  }}
                >
                  Cancelar
                </Button>
              </View>
            </View>
          )}
          <T muted style={{ fontSize: 13 }}>
            Las fichas se guardan en este perfil al tocar «Guardar mi perfil».
            Retirar un equipo conserva su ficha.
          </T>
        </>
      )}
    </Card>
  );
}
