import woo, { getWooCurrency } from "./woocommerce";
import { mapWooProduct, type WooProduct } from "./woo-mapper";
import type { Product } from "./types";
import { hasMiddleCharmTag } from "./charm-products";

const SHOP_PRODUCTS_TTL_MS = 30_000;
let cachedShopProducts: { products: Product[]; expiresAt: number } | undefined;
let pendingShopProducts: Promise<Product[]> | undefined;

export function getProducts(): Promise<Product[]> {
  if (cachedShopProducts && performance.now() < cachedShopProducts.expiresAt) {
    return Promise.resolve(cachedShopProducts.products);
  }

  pendingShopProducts ??= getProductCatalogue()
    .then(({ products }) => {
      cachedShopProducts = { products, expiresAt: performance.now() + SHOP_PRODUCTS_TTL_MS };
      return products;
    })
    .finally(() => {
      pendingShopProducts = undefined;
    });

  return pendingShopProducts;
}

export async function getProductCatalogue() {
  try {
    const perPage = 100;
    const [firstPage, currency] = await Promise.all([
      woo.get("products", {
        per_page: perPage,
        page: 1,
        status: "publish",
      }),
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
    const products: Product[] = firstPage.data.map(mapProduct);

    // WooCommerce caps each response at 100 products. Fetch the remaining pages
    // in small groups so the filters see the complete catalogue.
    for (let start = 2; start <= totalPages; start += 4) {
      const pages = await Promise.all(
        Array.from(
          { length: Math.min(4, totalPages - start + 1) },
          (_, index) =>
            woo.get("products", {
              per_page: perPage,
              page: start + index,
              status: "publish",
            }),
        ),
      );
      products.push(...pages.flatMap((page) => page.data.map(mapProduct)));
    }

    return { products, currency, middleCharmProductIds };
  } catch {
    // Axios errors carry API credentials in config/request. Never pass them to Next's error logger.
    throw new Error("دریافت محصولات از ووکامرس انجام نشد.");
  }
}
