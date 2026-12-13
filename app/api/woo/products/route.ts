import woo, { getWooCurrency } from "@/lib/woocommerce";
import { mapWooProduct, type WooProduct } from "@/lib/woo-mapper";

export async function GET() {
  try {
    const [response, currency] = await Promise.all([
      woo.get("products", { per_page: 12, status: "publish" }),
      getWooCurrency(),
    ]);

    return Response.json({
      success: true,
      products: response.data.map((product: WooProduct) =>
        mapWooProduct(product, currency),
      ),
    });
  } catch {
    return Response.json(
      { success: false, message: "Unable to load products" },
      { status: 500 },
    );
  }
}
