import woo, { getWooCurrency } from "./woocommerce";
import { isWooProductInStock, mapWooProduct } from "./woo-mapper";
import type { Product } from "./types";

export async function getProduct(slug: string): Promise<Product | null> {
  try {
    const [response, currency] = await Promise.all([
      woo.get("products", { slug, status: "publish", stock_status: "instock" }),
      getWooCurrency(),
    ]);
    const item = response.data?.[0];
    return item && isWooProductInStock(item) ? mapWooProduct(item, currency) : null;
  } catch {
    throw new Error("دریافت محصول از ووکامرس انجام نشد.");
  }
}
