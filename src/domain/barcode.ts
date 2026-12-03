export function normalizeBarcode(raw: string) {
  const code = raw.trim().replace(/\s/g, "");
  if (!/^\d{8}$|^\d{12,14}$/.test(code))
    throw Error("Ingresá un código de 8, 12, 13 o 14 dígitos.");
  return code;
}
