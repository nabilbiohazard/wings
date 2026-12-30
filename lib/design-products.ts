import type { Product } from "./types";
import { isCharmProduct } from "./charm-products";
import { designRules } from "./design-rules";

export type DesignProduct = Pick<
  Product,
  | "id"
  | "name"
  | "slug"
  | "image"
  | "price"
  | "category"
  | "categories"
  | "isInStock"
  | "hasOptions"
  | "charmLayout"
  | "hiddenCharmProductIds"
> & { productImage?: string; acceptsMiddleCharms?: boolean };

export function isCustomizable(
  product: Pick<Product, "name" | "category" | "categories">,
) {
  if (isCharmProduct(product)) return false;
  const text = `${product.name} ${product.category} ${product.categories?.map((item) => `${item.name} ${item.slug}`).join(" ") || ""}`;
  if (/لباس|پوشاک|clothing|apparel|\bdress\b|\bshirt\b/i.test(text))
    return false;
  return designRules(product).kind !== "other";
}

export function toDesignProduct(product: Product, acceptsMiddleCharms = false): DesignProduct {
  const rules = designRules(product);
  const layout = product.charmLayout;
  return {
    id: product.id,
    acceptsMiddleCharms,
    hiddenCharmProductIds: product.hiddenCharmProductIds,
    charmLayout:
      rules.kind === "necklace" && layout?.maxCharms === 1
        ? { ...layout, maxCharms: layout.slots.length }
        : layout,
    name: product.name,
    slug: product.slug,
    image: layout?.image ?? product.image,
    productImage: product.image,
    price: product.price,
    category:
      rules.kind === "necklace" || rules.kind === "bracelet"
        ? rules.label
        : (product.categories?.[0]?.name ?? product.category),
    categories: product.categories,
    isInStock: product.isInStock,
    hasOptions: product.hasOptions,
  };
}

export function customizationHref(productId: number) {
  return `/custom-design?product=${productId}`;
}
