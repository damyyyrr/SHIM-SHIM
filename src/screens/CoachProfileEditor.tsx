import React from "react";
import { View } from "react-native";
import { Button, Field, NumberField, T, shared } from "../ui/components";
import { CoachProfile, defaultCoachProfile } from "../domain/coach-profile";
export function CoachProfileEditor({
  value,
  onChange,
}: {
  value?: CoachProfile;
  onChange: (v: CoachProfile) => void;
}) {
  const v = value ?? defaultCoachProfile;
  return (
    <View style={{ gap: 12 }}>
      <T style={shared.title}>Tu coach, a tu ritmo</T>
      <T muted>
        Completá lo que te sirva. Las limitaciones son opcionales y no se usan
        para diagnosticar.
      </T>
      <T style={shared.label}>Experiencia</T>
      <View style={[shared.row, { flexWrap: "wrap" }]}>
        {(["new", "returning", "regular"] as const).map((x, i) => (
          <Button
            key={x}
            variant={v.experience === x ? "primary" : "secondary"}
            onPress={() => onChange({ ...v, experience: x })}
          >
            {["Estoy empezando", "Estoy retomando", "Entreno habitualmente"][i]}
          </Button>
        ))}
      </View>
      <T style={shared.label}>Días disponibles (no son una obligación)</T>
      <View style={[shared.row, { flexWrap: "wrap" }]}>
        {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((d, i) => (
          <Button
            key={d}
            variant={v.days.includes(i) ? "primary" : "secondary"}
            onPress={() =>
              onChange({
                ...v,
                days: v.days.includes(i)
                  ? v.days.filter((n) => n !== i)
                  : [...v.days, i],
              })
            }
          >
            {d}
          </Button>
        ))}
      </View>
      <NumberField
        label="Minutos por sesión"
        value={v.sessionMinutes}
        min={10}
        max={180}
        integer
        onChange={(sessionMinutes) => onChange({ ...v, sessionMinutes })}
      />
      <Field
        label="Preferencias y ejercicios que disfrutás"
        multiline
        value={v.preferences}
        maxLength={1500}
        onChangeText={(preferences) => onChange({ ...v, preferences })}
      />
      <Field
        label="Algo que deba tener en cuenta (opcional)"
        multiline
        value={v.limitations ?? ""}
        maxLength={1500}
        onChangeText={(limitations) => onChange({ ...v, limitations })}
      />
      <T style={shared.label}>Cómo querés que te hable Copito</T>
      <View style={[shared.row, { flexWrap: "wrap" }]}>
        {(["gentle", "direct", "technical"] as const).map((tone, i) => (
          <Button
            key={tone}
            variant={v.tone === tone ? "primary" : "secondary"}
            onPress={() => onChange({ ...v, tone })}
          >
            {["Tranquilo", "Directo", "Con más detalle"][i]}
          </Button>
        ))}
      </View>
    </View>
  );
}
