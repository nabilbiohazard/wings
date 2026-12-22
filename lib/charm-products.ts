import type { Product } from "./types";
import type { CharmData } from "../components/custom-design/Charm";
import type { DesignProduct } from "./design-products";

export type CharmCategory = {
  id: number;
  name: string;
  slug: string;
  parent: number;
};

export type ProductTag = { name?: string; slug?: string };

export function isCharmCompatibleWithBase(
  charm: Pick<CharmData, "product_id" | "parentProductId" | "middleCharm">,
  base: Pick<DesignProduct, "acceptsMiddleCharms" | "hiddenCharmProductIds"> | null,
) {
  if (!base) return true;
  if (!base.acceptsMiddleCharms && charm.middleCharm) return false;
  const productId = charm.parentProductId ?? charm.product_id;
  return productId === undefined || !base.hiddenCharmProductIds?.includes(productId);
}

export function hasMiddleCharmTag(tags: ProductTag[] = []) {
  return tags.some(({ name, slug }) =>
    [name, slug].some((value) => {
      if (!value) return false;
      try {
        value = decodeURIComponent(value);
      } catch {
        // Keep malformed slugs as supplied.
      }
      const label = value
        .replace(/[يك]/g, (letter) => (letter === "ي" ? "ی" : "ک"))
        .replace(/[\s\u200c\u200d_-]/g, "");
      return /^(?:چارم(?:های?)?میانی(?:میخورند?)?|(?:middle|middel)charms?)$/i.test(label);
    }),
  );
}

export function isCharmCategory(value: string) {
  try {
    value = decodeURIComponent(value);
  } catch {
    /* Keep a malformed slug as supplied. */
  }
  return /^(?:چارم(?:ها)?|charms?)$/i.test(
    value.normalize("NFKC").replace(/[\s\u200c_-]/g, ""),
  );
}
export function charmCategoryIds(categories: CharmCategory[]) {
  const ids = new Set(
    categories
      .filter(
        (item) => isCharmCategory(item.name) || isCharmCategory(item.slug),
      )
      .map((item) => item.id),
  );
  let changed = true;
  while (changed) {
    changed = false;
    for (const category of categories)
      if (ids.has(category.parent) && !ids.has(category.id)) {
        ids.add(category.id);
        changed = true;
      }
  }
  return ids;
}
export function isCharmProduct(
  product: Pick<Product, "category" | "categories">,
  ids?: ReadonlySet<number>,
) {
  return (
    isCharmCategory(product.category) ||
    Boolean(
      product.categories?.some(
        (category) =>
          ids?.has(category.id) ||
          isCharmCategory(category.name) ||
          isCharmCategory(category.slug),
      ),
    )
  );
}
