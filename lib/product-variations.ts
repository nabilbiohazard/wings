import type { Variation, VariationAttribute } from "./commerce-types";

export function isImageAttribute({ key, name }: VariationAttribute) {
  const slug = key.replace(/^attribute_(?:pa_)?/, "");
  return (
    /^(?:colou?r|material|metal)(?:$|[-_])/i.test(slug) ||
    /^(?:رنگ|جنس|متریال|colou?r|material|metal)(?:$|[\s‌_-])/i.test(name.trim())
  );
}

export function matchesVariation(
  variation: Variation,
  attributes: VariationAttribute[],
  selection: Record<string, string>,
) {
  return attributes.every(
    ({ key }) =>
      !selection[key] ||
      !variation.attributes[key] ||
      variation.attributes[key] === selection[key],
  );
}

export function findVariationImage(
  variations: Variation[],
  imageAttributes: VariationAttribute[],
  selection: Record<string, string>,
) {
  const chosen = imageAttributes.filter(({ key }) => selection[key]);
  if (chosen.length === 0) return;

  let image: string | undefined;
  let specificity = -1;
  for (const variation of variations) {
    if (!variation.image || !matchesVariation(variation, chosen, selection)) continue;

    // Prefer a photo assigned to the selected values over an "Any" variation.
    // Use WooCommerce's order to break ties across sizes.
    const fixed = chosen.filter(({ key }) => variation.attributes[key]).length;
    if (fixed === chosen.length) return variation.image;
    if (fixed > specificity) {
      image = variation.image;
      specificity = fixed;
    }
  }
  return image;
}
