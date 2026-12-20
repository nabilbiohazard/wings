import woo, { getWooCurrency } from "@/lib/woocommerce";
import { isWooProductInStock, mapWooProduct, type WooProduct } from "@/lib/woo-mapper";
import { homeProductCategories, normalizeCategory } from "@/lib/products";
import type { ProductCategory } from "@/lib/types";

async function findCategoryIds(aliases: readonly string[]) {
  const names = new Set(aliases.map(normalizeCategory));
  const ids: number[] = [];
  let totalPages = 1;

  for (let page = 1; page <= totalPages; page++) {
    const response = await woo.get("products/categories", {
      per_page: 100,
      page,
      hide_empty: false,
      _fields: "id,name,slug",
    });
    totalPages = Number(response.headers["x-wp-totalpages"]) || 1;
    for (const { id, name, slug } of response.data as ProductCategory[]) {
      if (names.has(normalizeCategory(name)) || names.has(normalizeCategory(slug))) {
        ids.push(id);
      }
    }
  }

  return ids;
}

export async function GET(request: Request) {
  const category = new URL(request.url).searchParams.get("category") ?? "all";
  const filter = homeProductCategories.find(({ id }) => id === category);
  if (!filter) {
    return Response.json(
      { success: false, message: "Unknown product category" },
      { status: 400 },
    );
  }

  try {
    const params: { per_page: number; status: string; stock_status: string; category?: string } = {
      per_page: 12,
      status: "publish",
      stock_status: "instock",
    };

    if (filter.id !== "all") {
      const ids = await findCategoryIds(filter.aliases);
      if (!ids.length) return Response.json({ success: true, products: [] });

      params.category = ids.join(",");
      params.per_page = 7;
    }

    const [response, currency] = await Promise.all([
      woo.get("products", params),
      getWooCurrency(),
    ]);

    return Response.json({
      success: true,
      products: (response.data as WooProduct[])
        .filter(isWooProductInStock)
        .map((product) => mapWooProduct(product, currency)),
    });
  } catch {
    return Response.json(
      { success: false, message: "Unable to load products" },
      { status: 500 },
    );
  }
}
