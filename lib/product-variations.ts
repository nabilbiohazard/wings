import type { Variation, VariationAttribute } from "./commerce-types";

export function twoColorOptions(
  variations: { attributes: { name: string; slug?: string; option: string }[] }[],
): [string, string] | undefined {
  if (variations.length !== 2) return;

  const [first, second] = variations.map(({ attributes }) => {
    if (attributes.length !== 1) return;
    const { name, slug, option } = attributes[0];
    const color = [name, slug].some((value) =>
      value && /^(?:attribute_)?(?:pa_)?(?:colou?rs?|رنگ)(?:$|[\s\u200c_-])/i.test(value.trim()),
    );
    return color ? option?.trim() : undefined;
  });
  if (first && second && first.normalize("NFKC").toLowerCase() !== second.normalize("NFKC").toLowerCase()) {
    return [first, second];
  }
}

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
