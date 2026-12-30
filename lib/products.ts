import type { Category, Product } from "./types";

export type { Category };

export const categories = [
  { id: "necklace", name: "گردنبند", english: "Necklaces", tagline: "نزدیک به قلبت", image: "/images/collection-necklaces.png" },
  { id: "bracelet", name: "دستبند", english: "Bracelets", tagline: "همراه لحظه‌های تو", image: "/images/collection-bracelets.png" },
  { id: "earrings", name: "گوشواره", english: "Earrings", tagline: "یک درخشش کوچک", image: "/images/collection-earrings-new.png" },
  { id: "rings", name: "انگشتر", english: "Rings", tagline: "درخشش در هر اشاره", image: "/images/collection-rings.webp" },
  { id: "charms", name: "چارم", english: "Charms", tagline: "داستان خودت را بساز", image: "/images/collection-charms.webp" },
];

const charmAliases = ["charm", "charms", "چارم", "چارم‌ها"];
const ringAliases = ["ring", "rings", "انگشتر", "انگشترها"];

export const homeProductCategories = [
  { id: "all", name: "همه", aliases: [] },
  {
    id: "necklace",
    name: "گردبند",
    aliases: ["necklace", "necklaces", "گردبند", "گردنبند", "گردنبندها", "گردنبند خودت بساز", "گرذنبند خودت بساز"],
  },
  {
    id: "bracelet",
    name: "دستبند",
    aliases: ["bracelet", "bracelets", "دستبند", "دستبندها", "دستبند خودت بساز"],
  },
  { id: "charms", name: "چارم", aliases: charmAliases },
  { id: "rings", name: "انگشتر", aliases: ringAliases },
  { id: "earrings", name: "گوشواره", aliases: ["earring", "earrings", "گوشواره", "گوشواره‌ها"] },
] as const;

const categoryAliases = new Map([
  ["necklace", ["necklace", "necklaces", "گردنبند", "گردنبندها"]],
  ["bracelet", ["bracelet", "bracelets", "دستبند", "دستبندها"]],
  ["earrings", ["earring", "earrings", "گوشواره", "گوشواره‌ها"]],
  ["rings", ringAliases],
  ["charms", charmAliases],
]);

function decodeCategory(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function normalizeCategory(value: string) {
  return decodeCategory(value)
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\s\u200c_-]+/g, "");
}

export function matchesProductCategory(
  product: Pick<Product, "category" | "categories">,
  category: string,
) {
  if (category === "all") return true;

  const terms = product.categories ?? [];
  const aliases = categoryAliases.get(category);
  if (aliases) {
    const names = [product.category, ...terms.flatMap(({ slug, name }) => [slug, name])];
    const normalizedNames = names.map(normalizeCategory);
    return aliases.some((alias) => normalizedNames.includes(normalizeCategory(alias)));
  }

  const slug = decodeCategory(category);
  return [product.category, ...terms.map((term) => term.slug)].some(
    (value) => decodeCategory(value) === slug,
  );
}

export const persianNumber = (value:number) =>
  new Intl.NumberFormat("fa-IR").format(value);
