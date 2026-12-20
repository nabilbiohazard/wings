import woo, { getWooCurrency } from "./woocommerce";
import { isWooProductInStock, mapWooProduct, type WooProduct } from "./woo-mapper";
import type { Product } from "./types";
import { hasMiddleCharmTag } from "./charm-products";

const SHOP_PRODUCTS_TTL_MS = 30_000;
const SHOP_PRODUCT_FIELDS = [
  "id",
  "type",
  "name",
  "slug",
  "sku",
  "images",
  "categories",
  "attributes",
  "prices",
  "price",
  "regular_price",
  "sale_price",
  "on_sale",
  "is_in_stock",
  "stock_status",
  "stock_availability",
  "is_purchasable",
  "purchasable",
  "average_rating",
  "review_count",
  "has_options",
] satisfies Array<keyof WooProduct>;

let cachedShopProducts: { products: Product[]; expiresAt: number } | undefined;
let pendingShopProducts: Promise<Product[]> | undefined;

export function getProducts(): Promise<Product[]> {
  if (cachedShopProducts && performance.now() < cachedShopProducts.expiresAt) {
    return Promise.resolve(cachedShopProducts.products);
  }

  pendingShopProducts ??= getProductCatalogue({ fields: SHOP_PRODUCT_FIELDS.join(",") })
    .then(({ products }) => {
      cachedShopProducts = { products, expiresAt: performance.now() + SHOP_PRODUCTS_TTL_MS };
      return products;
    })
    .finally(() => {
      pendingShopProducts = undefined;
    });

  return pendingShopProducts;
}

export async function getProductCatalogue({
  fields,
  category,
}: {
  fields?: string;
  category?: string;
} = {}) {
  try {
    const query = {
      per_page: 100,
      status: "publish",
      stock_status: "instock",
      ...(fields ? { _fields: fields } : {}),
      ...(category ? { category } : {}),
    };
    const [firstPage, currency] = await Promise.all([
      woo.get("products", { ...query, page: 1 }),
      getWooCurrency(),
    ]);
    const middleCharmProductIds = new Set<number>();
    function mapProduct(product: WooProduct) {
      const mapped = mapWooProduct(product, currency);
      if (hasMiddleCharmTag(product.tags)) middleCharmProductIds.add(mapped.id);
      return mapped;
    }

    const reportedPages = Number(firstPage.headers?.["x-wp-totalpages"] ?? 1);
    const totalPages = Number.isFinite(reportedPages)
      ? Math.max(1, reportedPages)
      : 1;
    const products: Product[] = firstPage.data.filter(isWooProductInStock).map(mapProduct);

    // WooCommerce caps each response at 100 products. Fetch the remaining pages
    // in small groups so the filters see the complete catalogue.
    for (let start = 2; start <= totalPages; start += 4) {
      const pages = await Promise.all(
        Array.from(
          { length: Math.min(4, totalPages - start + 1) },
          (_, index) => woo.get("products", { ...query, page: start + index }),
        ),
      );
      products.push(...pages.flatMap((page) => page.data.filter(isWooProductInStock).map(mapProduct)));
    }

    return { products, currency, middleCharmProductIds };
  } catch {
    // Axios errors carry API credentials in config/request. Never pass them to Next's error logger.
    throw new Error("دریافت محصولات از ووکامرس انجام نشد.");
  }
}
