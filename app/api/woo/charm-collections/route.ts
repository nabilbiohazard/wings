import { wpFetch } from "@/lib/wordpress";
import woo from "@/lib/woocommerce";
import { isWooProductInStock, type WooProduct } from "@/lib/woo-mapper";
import {
  homeCharmCollectionIds,
  type HomeCharmCollections,
  type HomeCollectionCharm,
} from "@/lib/home-charm-collections";

function isCharm(value: unknown): value is HomeCollectionCharm {
  if (!value || typeof value !== "object") return false;
  const { id, name, slug, image } = value as Partial<HomeCollectionCharm>;
  return (
    typeof id === "number" && Number.isSafeInteger(id) && id > 0 &&
    typeof name === "string" && Boolean(name.trim()) &&
    typeof slug === "string" && Boolean(slug.trim()) && !/[\\/]/.test(slug) &&
    typeof image === "string" &&
    (image === "" || (URL.canParse(image) && ["https:", "http:"].includes(new URL(image).protocol)))
  );
}

export async function GET() {
  const collections: HomeCharmCollections = {};
  try {
    const data = await wpFetch<{ collections?: Record<string, unknown> }>(
      "/wings-charm-collections/v1/collections",
      { signal: AbortSignal.timeout(5_000) },
    );
    for (const id of homeCharmCollectionIds) {
      const charms = data?.collections?.[id];
      if (Array.isArray(charms)) {
        collections[id] = charms.filter(isCharm).slice(0, 10).map(({ id, name, slug, image }) => ({ id, name, slug, image }));
      }
    }
    const productIds = [...new Set(Object.values(collections).flatMap(
      (charms) => charms.map(({ id }) => id),
    ))];
    if (productIds.length > 0) {
      const { data: products } = await woo.get("products", {
        include: productIds.join(","),
        per_page: productIds.length,
        status: "publish",
        stock_status: "instock",
        _fields: "id,is_in_stock,stock_status",
      });
      const inStockIds = new Set((products as WooProduct[])
        .filter(isWooProductInStock)
        .map(({ id }) => Number(id)));

      for (const id of homeCharmCollectionIds) {
        const charms = collections[id];
        if (charms) {
          collections[id] = charms.filter((charm) => inStockIds.has(charm.id));
        }
      }
    }
  } catch {
    // Keep the original artwork when the curated products cannot be verified.
    return Response.json({ collections: {} });
  }
  return Response.json({ collections });
}
