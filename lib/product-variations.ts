import type { Variation, VariationAttribute, VariationCatalogue } from "./commerce-types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isStringMap(value: unknown) {
  // PHP can serialize an empty attribute map as [].
  if (Array.isArray(value)) return value.length === 0;
  return isRecord(value) && Object.values(value).every((item) => typeof item === "string");
}

export function isVariationCatalogue(value: unknown): value is VariationCatalogue {
  if (!isRecord(value) || !Array.isArray(value.attributes) || !Array.isArray(value.variations)) {
    return false;
  }

  return (
    (value.defaults === undefined || isStringMap(value.defaults)) &&
    value.attributes.every((attribute: unknown) =>
      isRecord(attribute) &&
      typeof attribute.key === "string" &&
      typeof attribute.name === "string" &&
      Array.isArray(attribute.options) &&
      attribute.options.every((option: unknown) =>
        isRecord(option) && typeof option.value === "string" && typeof option.label === "string",
      ),
    ) &&
    value.variations.every((variation: unknown) =>
      isRecord(variation) &&
      Number.isSafeInteger(variation.id) &&
      typeof variation.label === "string" &&
      typeof variation.price === "string" &&
      typeof variation.currency === "string" &&
      typeof variation.in_stock === "boolean" &&
      typeof variation.purchasable === "boolean" &&
      isStringMap(variation.attributes) &&
      (variation.image === undefined || typeof variation.image === "string") &&
      (variation.weight === undefined || typeof variation.weight === "string"),
    )
  );
}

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
