import { parseCharmLayout } from "./charm-layout";
import { parseCharmArtwork } from "./charm-artwork";
import { toToman } from "./commerce-types";
import type { Product } from "./types";
import type { ProductTag } from "./charm-products";

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

type WooPrice = string | number | null;

function roundedPrice(value: NonNullable<WooPrice>, currency: string) {
  const price = toToman(value, currency);
  return Number.isFinite(price) ? Math.round(price) : 0;
}

export interface WooProduct {
  wings_charm_artwork?: unknown;
  wings_hidden_charm_product_ids?: unknown;
  meta_data?: { key: string; value: unknown }[];
  id: string | number;
  type?: string;
  name?: string;
  slug?: string;
  sku?: string;
  images?: { src?: string | null }[];
  categories?: { id: string | number; name?: string; slug?: string }[];
  tags?: ProductTag[];
  prices?: {
    price?: WooPrice;
    regular_price?: WooPrice;
    sale_price?: WooPrice;
    currency_code?: string;
  };
  price?: WooPrice;
  regular_price?: WooPrice;
  sale_price?: WooPrice;
  is_in_stock?: boolean;
  stock_status?: string;
  is_purchasable?: boolean;
  purchasable?: boolean;
  on_sale?: boolean;
  short_description?: string;
  description?: string;
  stock_availability?: { class?: string };
  low_stock_remaining?: number | null;
  average_rating?: string | number;
  review_count?: string | number;
  has_options?: boolean;
  attributes?: {
    name?: string;
    visible?: boolean;
    variation?: boolean;
    terms?: { name: string }[];
    options?: string[];
  }[];
}

export function isWooProductInStock(
  product: Pick<WooProduct, "is_in_stock" | "stock_status">,
) {
  return (
    product.is_in_stock !== false &&
    (!product.stock_status || product.stock_status === "instock")
  );
}

export function mapWooProduct(
  product: WooProduct,
  storeCurrency: string,
): Product {
  const images: string[] =
    product.images
      ?.map((image) => image?.src)
      .filter(
        (src): src is string => typeof src === "string" && src.length > 0,
      ) ?? [];

  if (product.sku === "BC-2" && images.length === 0) {
    images.push("/images/bracelet-bc-2.webp");
  }
  const charmLayout = parseCharmLayout(
    product.meta_data?.find((item) => item.key === "_wings_charm_layout")
      ?.value,
    images[0],
  );
  const hiddenCharmProductIds = Array.isArray(product.wings_hidden_charm_product_ids)
    ? Array.from(new Set(product.wings_hidden_charm_product_ids.filter(
        (id): id is number => Number.isSafeInteger(id) && id > 0,
      )))
    : undefined;

  const priceSource = product.prices?.price ?? product.price ?? 0;

  const regularPriceSource =
    product.prices?.regular_price ?? product.regular_price ?? priceSource;

  const salePriceSource =
    product.prices?.sale_price ?? product.sale_price ?? priceSource;

  const currency = product.prices?.currency_code ?? storeCurrency;

  const isPurchasable =
    typeof product.is_purchasable === "boolean"
      ? product.is_purchasable
      : typeof product.purchasable === "boolean"
        ? product.purchasable
        : true;

  return {
    id: Number(product.id),
    charmLayout,
    hiddenCharmProductIds,
    charmArtwork: parseCharmArtwork(product.wings_charm_artwork),
    type: product.type,

    name: product.name ?? "",

    slug: safeDecode(product.slug ?? ""),

    sku: product.sku ?? "",

    category: product.categories?.[0]?.slug ?? "all",

    categories:
      product.categories?.map((category) => ({
        id: Number(category.id),
        name: category.name ?? "",
        slug: category.slug ?? "",
      })) ?? [],

    price: roundedPrice(priceSource, currency),

    regularPrice: roundedPrice(regularPriceSource, currency),

    salePrice: roundedPrice(salePriceSource, currency),

    onSale: product.on_sale ?? false,

    image: images[0] ?? "/images/product-placeholder.svg",

    images,

    shortDescription: product.short_description ?? "",

    description: product.description ?? "",

    isInStock: isWooProductInStock(product),

    isPurchasable,

    stockStatus:
      product.stock_status ?? product.stock_availability?.class ?? "",

    lowStockRemaining: product.low_stock_remaining ?? null,

    averageRating: Number(product.average_rating ?? 0),

    reviewCount: Number(product.review_count ?? 0),

    hasOptions: product.has_options ?? product.type === "variable",

    attributes:
      product.attributes?.map((attribute) => ({
        name: attribute.name ?? "",
        visible: attribute.visible,
        variation: attribute.variation,

        options:
          attribute.terms?.map((term) => term.name) ?? attribute.options ?? [],
      })) ?? [],
  };
}
