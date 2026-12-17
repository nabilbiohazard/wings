import "server-only";
import woo from "./woocommerce";
import { getProductCatalogue } from "./get-products";
import { charmCategoryIds, isCharmProduct } from "./charm-products";
import type { CharmCategory } from "./charm-products";
import { parseCharmArtwork } from "./charm-artwork";
import { toToman } from "./commerce-types";
import { twoColorOptions } from "./product-variations";
import type { Product } from "./types";
import type { CharmData } from "@/components/custom-design/Charm";

type WooVariation = {
  id: number;
  status: string;
  price: string;
  stock_status: string;
  purchasable?: boolean;
  image?: { src?: string };
  wings_charm_artwork?: unknown;
  attributes: { name: string; slug?: string; option: string }[];
};
async function pages<T>(
  path: string,
  params: Record<string, unknown> = {},
): Promise<T[]> {
  const first = await woo.get(path, { per_page: 100, page: 1, ...params });
  const items: T[] = first.data;
  const count = Number(first.headers?.["x-wp-totalpages"] || 1);
  for (let page = 2; page <= count; page++) {
    const response = await woo.get(path, { per_page: 100, page, ...params });
    items.push(...response.data);
  }
  return items;
}

async function getCharmOptions(
  product: Product,
  currency: string,
  middleCharm: boolean,
): Promise<CharmData[]> {
  const image =
    product.image === "/images/product-placeholder.svg" ? "" : product.image;

  if (product.hasOptions) {
    const variations = (await pages<WooVariation>(
      `products/${product.id}/variations`,
    )).filter((item) => item.status === "publish");
    const colors = twoColorOptions(variations);

    return variations.map((variation, index) => {
      const artwork = parseCharmArtwork(variation.wings_charm_artwork);
      const src = artwork?.image || variation.image?.src || image;
      const color = colors?.[index];

      return {
        id: `woo-${variation.id}`,
        product_id: variation.id,
        middleCharm,
        name: `${product.name} · ${variation.attributes.map((item) => `${item.name}: ${item.option || "انتخاب نشده"}`).join("، ")}`,
        colorChoice: color ? { parentId: product.id, name: product.name, color } : undefined,
        image: src,
        price: variation.price === "" ? undefined : toToman(variation.price, currency),
        category: "چارم‌ها",
        attachment: artwork?.attachment ?? { x: 50, y: 30 },
        available:
          Boolean(src) &&
          variation.price !== "" &&
          variation.stock_status === "instock" &&
          variation.purchasable !== false &&
          variation.attributes.every((item) => Boolean(item.option)),
      };
    });
  }

  if (product.type && product.type !== "simple") return [];

  const src = product.charmArtwork?.image || image;
  return [{
    id: `woo-${product.id}`,
    product_id: product.id,
    middleCharm,
    name: product.name,
    image: src,
    price: product.price,
    category: "چارم‌ها",
    attachment: product.charmArtwork?.attachment ?? { x: 50, y: 30 },
    available:
      Boolean(src) &&
      product.isInStock !== false &&
      product.isPurchasable !== false,
  }];
}

export async function getCharms(): Promise<CharmData[]> {
  try {
    const [{ products, currency, middleCharmProductIds }, categories] = await Promise.all([
      getProductCatalogue(),
      pages<CharmCategory>("products/categories", { hide_empty: false }),
    ]);
    const ids = charmCategoryIds(categories);
    const charms = products.filter((product) => isCharmProduct(product, ids));
    const result: CharmData[] = [];

    // Limit concurrent WooCommerce requests while preserving catalogue order.
    const batchSize = 4;
    for (let start = 0; start < charms.length; start += batchSize) {
      const options = await Promise.all(
        charms.slice(start, start + batchSize).map((product) =>
          getCharmOptions(product, currency, middleCharmProductIds.has(product.id)),
        ),
      );
      for (const group of options) result.push(...group);
    }
    return result;
  } catch {
    throw new Error("دریافت چارم‌های فروشگاه انجام نشد؛ دوباره تلاش کنید.");
  }
}
