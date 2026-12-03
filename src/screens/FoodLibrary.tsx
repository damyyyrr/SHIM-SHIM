import React, { useState } from "react";
import { View, Pressable } from "react-native";
import { useApp } from "../data/AppContext";
import { id, localDateKey, numberLabel } from "../domain/types";
import {
  FoodTemplate,
  putFoodTemplate,
  templateFromMeal,
  mealFromTemplate,
  foodTemplateSchema,
} from "../domain/food-library";
import {
  Badge,
  Button,
  Card,
  Field,
  NumberField,
  Sheet,
  shared,
  T,
} from "../ui/components";
import { colors as c, fonts as f } from "../ui/theme";
import { FoodSnapshot, calculateFood } from "../domain/food";
import { cloneData } from "../domain/clone";
export function FoodLibrary({ date }: { date: string }) {
  const { state, profile, saveProfile, addMeal } = useApp();
  const library = profile.foodLibrary ?? [];
  const [ingredientsDraft, setIngredients] = useState<FoodSnapshot[]>([]);
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState<FoodTemplate | null>(null),
    [name, setName] = useState(""),
    [aliases, setAliases] = useState(""),
    [yieldCount, setYield] = useState(1),
    [selected, setSelected] = useState<string[]>([]),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const recent = state.meals
    .filter((m) => m.profileId === profile.id && m.food)
    .slice(-20)
    .reverse();
  function save() {
    try {
      const ingredients = ingredientsDraft;
      const item = foodTemplateSchema.parse({
        id: editing?.id ?? id(),
        name,
        aliases: aliases
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        kind: editing?.kind ?? "recipe",
        ingredients,
        yieldServings: editing?.kind === "product" ? 1 : yieldCount,
        updatedAt: new Date().toISOString(),
      });
      saveProfile({ ...profile, foodLibrary: putFoodTemplate(library, item) });
      setOpen(false);
      setMessage("Guardado en tus habituales.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Revisá los ingredientes.");
    }
  }
  function log(item: FoodTemplate) {
    try {
      addMeal(
        mealFromTemplate(item, 1, {
          id: id(),
          profileId: profile.id,
          date,
          slot: "Otra comida",
        }),
      );
      setMessage(
        `Agregué una porción de ${item.name}. Podés corregirla con Mimo.`,
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "No se pudo registrar.");
    }
  }
  return (
    <Card>
      <View style={shared.between}>
        <T style={{ fontFamily: f.rounded, fontSize: 22 }}>Tus habituales</T>
        <Button
          variant="ghost"
          onPress={() => {
            setIngredients([]);
            setEditing(null);
            setName("");
            setAliases("");
            setYield(1);
            setSelected([]);
            setError("");
            setOpen(true);
          }}
        >
          Crear receta
        </Button>
      </View>
      {!library.length && (
        <T muted>
          Guardá un producto con su porción o armá una receta con ingredientes
          que ya registraste.
        </T>
      )}
      {library.map((item) => (
        <View
          key={item.id}
          style={{
            gap: 8,
            paddingVertical: 12,
            borderTopWidth: 1,
            borderColor: c.border,
          }}
        >
          <T style={{ fontFamily: f.bold }}>{item.name}</T>
          <T muted style={{ fontSize: 13 }}>
            {item.kind === "recipe"
              ? `${item.ingredients.length} ingredientes · rinde ${item.yieldServings} porciones`
              : "Porción habitual con fuente guardada"}
            {item.aliases.length ? " · " + item.aliases.join(", ") : ""}
          </T>
          <View style={[shared.row, { flexWrap: "wrap" }]}>
            <Button variant="secondary" onPress={() => log(item)}>
              Registrar una porción
            </Button>
            <Button
              variant="ghost"
              onPress={() => {
                setEditing(item);
                setIngredients(cloneData(item.ingredients));
                setName(item.name);
                setAliases(item.aliases.join(", "));
                setYield(item.yieldServings);
                setError("");
                setOpen(true);
              }}
            >
              Editar
            </Button>
            <Button
              variant="ghost"
              onPress={() => {
                saveProfile({
                  ...profile,
                  foodLibrary: library.filter((t) => t.id !== item.id),
                });
                setMessage(
                  "Quitado de habituales. Los registros anteriores se conservan.",
                );
              }}
            >
              Olvidar
            </Button>
          </View>
        </View>
      ))}
      {!!recent.length && (
        <>
          <T style={shared.label}>Guardar una porción reciente</T>
          {recent.slice(0, 4).map((m) => (
            <Button
              key={m.id}
              variant="ghost"
              onPress={() => {
                try {
                  saveProfile({
                    ...profile,
                    foodLibrary: putFoodTemplate(
                      library,
                      templateFromMeal(m, m.name, id()),
                    ),
                  });
                  setMessage("Producto guardado con su porción.");
                } catch (e) {
                  setMessage(
                    e instanceof Error ? e.message : "Revisá el producto.",
                  );
                }
              }}
            >
              {m.name} · {numberLabel(m.nutrition.calories * m.portions, 0)}{" "}
              kcal
            </Button>
          ))}
        </>
      )}
      {!!message && (
        <T accessibilityLiveRegion="polite" muted style={{ fontSize: 14 }}>
          {message}
        </T>
      )}
      <Sheet
        visible={open}
        title={editing ? "Editar habitual" : "Tu receta"}
        onClose={() => setOpen(false)}
        footer={<Button onPress={save}>Guardar habitual</Button>}
      >
        <Field
          label="Nombre"
          value={name}
          onChangeText={setName}
          maxLength={150}
        />
        <Field
          label="Cómo lo llamarías (alias separados por comas)"
          value={aliases}
          onChangeText={setAliases}
          maxLength={250}
        />
        {(editing?.kind ?? "recipe") === "recipe" && (
          <NumberField
            label="¿Cuántas porciones rinde?"
            value={yieldCount}
            min={0.1}
            max={1000}
            onChange={setYield}
          />
        )}
        {ingredientsDraft.map((item, k) => (
          <View key={k} style={{ gap: 8 }}>
            <T>
              {item.product.name} · {item.quantity.unit}
            </T>
            <NumberField
              label="Cantidad del ingrediente"
              value={item.quantity.amount}
              min={0.01}
              max={100000}
              onChange={(amount) => {
                try {
                  const next = calculateFood(item.product, {
                    ...item.quantity,
                    amount,
                  });
                  setIngredients(
                    ingredientsDraft.map((s, i) => (i === k ? next : s)),
                  );
                  setError("");
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Revisá la cantidad.",
                  );
                }
              }}
            />
            {(editing?.kind ?? "recipe") === "recipe" && (
              <Button
                variant="ghost"
                onPress={() =>
                  setIngredients(ingredientsDraft.filter((_, i) => i !== k))
                }
              >
                Quitar ingrediente
              </Button>
            )}
          </View>
        ))}
        {(editing?.kind ?? "recipe") === "recipe" && (
          <>
            <T style={shared.label}>
              Elegí los ingredientes y cantidades ya registrados
            </T>
            <T muted>
              La receta suma estas cantidades completas y las divide por el
              rendimiento. No modifica las comidas originales.
            </T>
            {recent.map((m) => (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                onPress={() =>
                  setIngredients([...ingredientsDraft, cloneData(m.food!)])
                }
                style={{
                  padding: 14,
                  borderRadius: 12,
                  backgroundColor: c.background,
                }}
              >
                <T>
                  Agregar {m.name} · {m.food!.quantity.amount}{" "}
                  {m.food!.quantity.unit} ·{" "}
                  {numberLabel(m.nutrition.calories, 0)} kcal
                </T>
              </Pressable>
            ))}
          </>
        )}
        {!!error && (
          <T accessibilityRole="alert" style={shared.error}>
            {error}
          </T>
        )}
      </Sheet>
    </Card>
  );
}
