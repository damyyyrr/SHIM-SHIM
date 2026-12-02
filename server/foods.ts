import { z } from "zod";
import {
  FoodProduct,
  FoodNutrients,
  foodProductSchema,
} from "../src/domain/food";

export type FoodConfig = { USDA_API_KEY?: string };
export class FoodLookupError extends Error {
  constructor(
    message: string,
    public status = 503,
  ) {
    super(message);
  }
}
const fields =
  "code,product_name,product_name_es,brands,quantity,product_quantity,product_quantity_unit,serving_quantity,serving_quantity_unit,serving_size,nutrition_data_per,nutriments,countries_tags,countries";
const offProduct = z.object({
  code: z.string().optional(),
  product_name: z.string().optional(),
  product_name_es: z.string().optional(),
  brands: z.union([z.string(), z.array(z.string())]).optional(),
  quantity: z.string().optional(),
  product_quantity: z.union([z.number(), z.string()]).optional(),
  product_quantity_unit: z.string().optional(),
  serving_quantity: z.union([z.number(), z.string()]).optional(),
  serving_quantity_unit: z.string().optional(),
  serving_size: z.string().optional(),
  nutrition_data_per: z.string().optional(),
  nutriments: z.record(z.string(), z.unknown()).optional(),
  countries_tags: z.array(z.string()).optional(),
});
const numeric = (v: unknown): number | null => {
  if (typeof v !== "number" && typeof v !== "string") return null;
  if (typeof v === "string" && !v.trim()) return null;
  const n = Number(typeof v === "string" ? v.replace(",", ".") : v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
function size(amount: unknown, unit: unknown, text?: string) {
  const n = numeric(amount);
  if (n && (unit === "g" || unit === "ml"))
    return { amount: n, unit } as { amount: number; unit: "g" | "ml" };
  // Deliberately do not interpret multipacks such as "6 x 20 g" as 20 g.
  const match = text?.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|kg|ml|l)$/i);
  if (!match) return null;
  return {
    amount:
      Number(match[1].replace(",", ".")) *
      (/^(kg|l)$/i.test(match[2]) ? 1000 : 1),
    unit: /l/i.test(match[2]) ? "ml" : "g",
  } as { amount: number; unit: "g" | "ml" };
}
export function normalizeOFF(
  raw: unknown,
  now = new Date(),
): FoodProduct | null {
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    const localized =
      record.product_name && typeof record.product_name === "object"
        ? (record.product_name as Record<string, unknown>)
        : null;
    raw = {
      ...record,
      ...(localized
        ? { product_name: localized.es ?? localized.main ?? localized.en }
        : {}),
      countries_tags: record.countries_tags ?? record.countries,
    };
  }
  const result = offProduct.safeParse(raw);
  if (!result.success) return null;
  const p = result.data,
    name = p.product_name_es || p.product_name;
  if (!name || !p.code || !/^\d{8,14}$/.test(p.code)) return null;
  const n = p.nutriments ?? {};
  const servingSize = size(
    p.serving_quantity,
    p.serving_quantity_unit,
    p.serving_size,
  );
  const packageSize = size(
    p.product_quantity,
    p.product_quantity_unit,
    p.quantity,
  );
  const baseUnit =
    p.product_quantity_unit === "ml" || p.product_quantity_unit === "g"
      ? p.product_quantity_unit
      : (packageSize?.unit ?? servingSize?.unit);
  const basis =
    baseUnit === "ml" ? "100ml" : baseUnit === "g" ? "100g" : "100unknown";
  const has100 = [
    "energy-kcal_100g",
    "energy-kj_100g",
    "energy_100g",
    "proteins_100g",
    "carbohydrates_100g",
    "fat_100g",
  ].some((key) => numeric(n[key]) !== null);
  const suffix = has100 ? "_100g" : "_serving";
  const energyKj =
    numeric(n["energy-kj" + suffix]) ?? numeric(n["energy" + suffix]);
  const calories =
    numeric(n["energy-kcal" + suffix]) ??
    (energyKj === null ? null : Math.round((energyKj / 4.184) * 10000) / 10000);
  const product = foodProductSchema.safeParse({
    id: "off:" + p.code,
    name,
    brand: Array.isArray(p.brands)
      ? p.brands.map((b) => b.replace(/^xx:/, "")).join(", ")
      : (p.brands ?? ""),
    barcode: p.code,
    markets: (p.countries_tags ?? []).slice(0, 100),
    packageSize,
    servingSize,
    basis: has100 ? basis : "serving",
    nutrients: {
      calories,
      protein: numeric(n["proteins" + suffix]),
      carbs: numeric(n["carbohydrates" + suffix]),
      fat: numeric(n["fat" + suffix]),
    },
    source: {
      provider: "openfoodfacts",
      recordId: p.code,
      url: `https://world.openfoodfacts.org/product/${p.code}`,
      retrievedAt: now.toISOString(),
      attribution: "Open Food Facts y sus colaboradores",
      license: "ODbL 1.0 / Database Contents License",
    },
  });
  return product.success ? product.data : null;
}

export function normalizeUSDA(
  raw: unknown,
  now = new Date(),
): FoodProduct | null {
  const result = z
    .object({
      fdcId: z.number().int(),
      description: z.string(),
      brandOwner: z.string().optional(),
      brandName: z.string().optional(),
      gtinUpc: z.string().optional(),
      foodNutrients: z.array(
        z.object({
          nutrientId: z.number().optional(),
          value: z.number().optional(),
          amount: z.number().optional(),
          nutrient: z
            .object({ id: z.number(), unitName: z.string().optional() })
            .optional(),
        }),
      ),
    })
    .safeParse(raw);
  if (!result.success) return null;
  const p = result.data;
  const nutrient = (id: number) => {
    const item = p.foodNutrients.find(
      (n) => (n.nutrientId ?? n.nutrient?.id) === id,
    );
    return numeric(item?.value ?? item?.amount);
  };
  const kj = nutrient(1062);
  const nutrients: FoodNutrients = {
    calories:
      nutrient(1008) ??
      nutrient(2047) ??
      nutrient(2048) ??
      (kj === null ? null : kj / 4.184),
    protein: nutrient(1003),
    fat: nutrient(1004),
    carbs: nutrient(1005),
  };
  const product = foodProductSchema.safeParse({
    id: "usda:" + p.fdcId,
    name: p.description,
    brand: p.brandName ?? p.brandOwner ?? "",
    ...(p.gtinUpc && /^\d{8,14}$/.test(p.gtinUpc)
      ? { barcode: p.gtinUpc }
      : {}),
    markets: [],
    packageSize: null,
    servingSize: null,
    basis: "100g",
    nutrients,
    source: {
      provider: "usda",
      recordId: String(p.fdcId),
      url: `https://fdc.nal.usda.gov/food-details/${p.fdcId}/nutrients`,
      retrievedAt: now.toISOString(),
      attribution: "USDA Agricultural Research Service, FoodData Central",
      license: "CC0 1.0",
    },
  });
  return product.success ? product.data : null;
}

export function createFoodService(
  config: FoodConfig = {},
  transport: typeof fetch = fetch,
  clock: () => number = Date.now,
) {
  const cache = new Map<string, { until: number; value: FoodProduct[] }>();
  const windows = new Map<string, number[]>();
  const pending = new Map<string, Promise<FoodProduct[]>>();
  async function json(url: URL, signal?: AbortSignal, body?: object) {
    let response: Response;
    try {
      response = await transport(url, {
        ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
        headers: {
          Accept: "application/json",
          ...(body ? { "Content-Type": "application/json" } : {}),
          "User-Agent": "SHIM-SHIM/0.1 (https://github.com/damyyyrr/SHIM-SHIM)",
        },
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(10000)])
          : AbortSignal.timeout(10000),
      });
    } catch {
      throw new FoodLookupError(
        "No pude consultar la base de alimentos. Podés cargar los datos de la etiqueta manualmente.",
      );
    }
    if (response.status === 429)
      throw new FoodLookupError(
        "La base de alimentos alcanzó su límite temporal. Esperá antes de volver a buscar.",
        429,
      );
    if (response.status === 404) return null;
    if (!response.ok)
      throw new FoodLookupError(
        "La base de alimentos no está disponible. Probá más tarde o usá la etiqueta.",
        503,
      );
    if (Number(response.headers.get("content-length")) > 2_000_000)
      throw new FoodLookupError(
        "La respuesta de alimentos es demasiado grande.",
      );
    const text = await response.text();
    if (text.length > 2_000_000)
      throw new FoodLookupError(
        "La respuesta de alimentos es demasiado grande.",
      );
    try {
      return JSON.parse(text);
    } catch {
      throw new FoodLookupError(
        "La base de alimentos devolvió datos no válidos.",
      );
    }
  }
  async function cached(
    key: string,
    group: string,
    limit: number,
    load: () => Promise<FoodProduct[]>,
  ): Promise<FoodProduct[]> {
    const prior = cache.get(key);
    if (prior && prior.until > clock()) return structuredClone(prior.value);
    if (pending.has(key)) return structuredClone(await pending.get(key)!);
    const window = (windows.get(group) ?? []).filter(
      (t) => t > clock() - 60000,
    );
    if (window.length >= limit)
      throw new FoodLookupError(
        "Demasiadas búsquedas de alimentos. Esperá un minuto o usá un producto reciente.",
        429,
      );
    windows.set(group, [...window, clock()]);
    const task = load();
    pending.set(key, task);
    try {
      const value = await task;
      if (cache.size >= 100) cache.delete(cache.keys().next().value!);
      cache.set(key, {
        until: clock() + (value.length ? 15 * 60000 : 60000),
        value,
      });
      return structuredClone(value);
    } finally {
      pending.delete(key);
    }
  }
  return {
    async search(
      query: string,
      provider: "openfoodfacts" | "usda" = "openfoodfacts",
      market = "uy",
      signal?: AbortSignal,
    ) {
      const q = z.string().trim().min(2).max(100).parse(query);
      z.string()
        .regex(/^[a-z]{2}$/)
        .parse(market);
      if (provider === "usda" && !config.USDA_API_KEY)
        throw new FoodLookupError(
          "USDA todavía no está configurado. Usá Open Food Facts o los valores de la etiqueta.",
          503,
        );
      return cached(
        `${provider}:search:${market}:${q.toLocaleLowerCase()}`,
        provider + ":search",
        8,
        async () => {
          const url = new URL(
            provider === "usda"
              ? "https://api.nal.usda.gov/fdc/v1/foods/search"
              : "https://search.openfoodfacts.org/search",
          );
          if (provider === "usda") {
            url.searchParams.set("api_key", config.USDA_API_KEY!);
            url.searchParams.set("query", q);
            url.searchParams.set("pageSize", "10");
          }
          const data = await json(
            url,
            signal,
            provider === "openfoodfacts"
              ? {
                  q,
                  langs: ["es", "en"],
                  page_size: 10,
                  fields: fields.split(","),
                }
              : undefined,
          );
          const records = provider === "usda" ? data?.foods : data?.hits;
          if (!Array.isArray(records))
            throw new FoodLookupError(
              "La búsqueda no devolvió un catálogo válido.",
            );
          const products: FoodProduct[] = records
            .slice(0, 10)
            .map((p) =>
              provider === "usda" ? normalizeUSDA(p) : normalizeOFF(p),
            )
            .filter((p): p is FoodProduct => !!p);
          // Market is only a ranking hint: never relabel imports as Uruguayan.
          return market === "uy"
            ? products.sort(
                (a, b) =>
                  Number(b.markets.includes("en:uruguay")) -
                  Number(a.markets.includes("en:uruguay")),
              )
            : products;
        },
      );
    },
    async detail(id: string, signal?: AbortSignal) {
      const match = id.match(/^(off):(\d{8,14})$|^(usda):(\d{1,12})$/);
      if (!match)
        throw new FoodLookupError(
          "El identificador del alimento no es válido.",
          400,
        );
      const off = !!match[1],
        code = match[2] ?? match[4];
      if (!off && !config.USDA_API_KEY)
        throw new FoodLookupError("USDA todavía no está configurado.", 503);
      const products = await cached(
        "detail:" + id,
        off ? "off:detail" : "usda:detail",
        14,
        async () => {
          const url = new URL(
            off
              ? `https://world.openfoodfacts.org/api/v3.6/product/${code}.json`
              : `https://api.nal.usda.gov/fdc/v1/food/${code}`,
          );
          if (off) url.searchParams.set("fields", fields);
          else url.searchParams.set("api_key", config.USDA_API_KEY!);
          let data;
          try {
            data = await json(url, signal);
          } catch (error) {
            if (
              !off ||
              signal?.aborted ||
              (error instanceof FoodLookupError && error.status !== 503)
            )
              throw error;
            const fallback = await json(
              new URL(`https://search.openfoodfacts.org/document/${code}`),
              signal,
            );
            data = fallback ? { product: fallback } : null;
          }
          if (!data || (off && data.status === 0)) return [];
          const raw = off ? { ...data.product, code } : data;
          const product = off ? normalizeOFF(raw) : normalizeUSDA(raw);
          if (!product)
            throw new FoodLookupError(
              "La ficha del producto no contiene datos válidos. Revisá el envase.",
            );
          return [product];
        },
      );
      return products[0] ?? null;
    },
  };
}
export type FoodService = ReturnType<typeof createFoodService>;

export async function foodRoute(
  url: URL,
  service: FoodService,
  signal?: AbortSignal,
) {
  if (url.pathname === "/api/foods/search") {
    const provider = z
      .enum(["openfoodfacts", "usda"])
      .parse(url.searchParams.get("provider") ?? "openfoodfacts");
    return {
      products: await service.search(
        url.searchParams.get("q") ?? "",
        provider,
        url.searchParams.get("market") ?? "uy",
        signal,
      ),
      attribution:
        "Open Food Facts (ODbL / DbCL) · USDA FoodData Central (CC0). Datos de terceros: verificá el envase.",
    };
  }
  if (url.pathname === "/api/foods/product")
    return {
      product: await service.detail(url.searchParams.get("id") ?? "", signal),
    };
  throw new FoodLookupError("Ruta de alimentos no disponible.", 404);
}
