import { createFoodService } from "../server/foods";
const service = createFoodService();
async function main() {
  for (const query of ["oreo", "conaprole"]) {
    const products = await service.search(query);
    console.log(
      JSON.stringify(
        {
          query,
          found: products.length,
          withUruguayMarket: products.filter((p) =>
            p.markets.includes("en:uruguay"),
          ).length,
          presentations: products
            .slice(0, 3)
            .map((p) => ({
              id: p.id,
              name: p.name,
              brand: p.brand,
              packageSize: p.packageSize,
              basis: p.basis,
              complete: Object.values(p.nutrients).every((n) => n !== null),
            })),
        },
        null,
        2,
      ),
    );
    if (products[0]) {
      const detail = await service.detail(products[0].id);
      if (!detail || detail.id !== products[0].id)
        throw new Error("La ficha de detalle no coincide con el resultado.");
      console.log("Detalle de producto consultado correctamente.");
    }
  }
}
void main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
