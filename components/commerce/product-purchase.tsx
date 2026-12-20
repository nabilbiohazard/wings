"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import Image from "next/image";
import styles from "./product-purchase.module.css";
import { commerce } from "@/lib/commerce-client";
import { money, cartPayload, toToman, variationPriceRange } from "@/lib/commerce-types";
import type { VariationAttribute, VariationCatalogue } from "@/lib/commerce-types";
import { findVariationImage, isImageAttribute, isVariationCatalogue, matchesVariation } from "@/lib/product-variations";
import type { Product } from "@/lib/types";
import { useShop } from "@/components/shop-provider";
import { useCommerce } from "./provider";
import type { SavedDesign } from "@/lib/saved-designs";
import type { CartItem } from "@/lib/commerce-types";

export function ProductPurchase({
  product,
  design,
  onAdded,
  beforeAdd,
  stacked = false,
  imageOptions = false,
  renderLayout,
}: {
  product: Pick<
    Product,
    | "id"
    | "name"
    | "image"
    | "price"
    | "hasOptions"
    | "isInStock"
    | "isPurchasable"
  >;
  design?: SavedDesign;
  onAdded?: () => void;
  beforeAdd?: ReactNode;
  stacked?: boolean;
  imageOptions?: boolean;
  renderLayout?: (layout: {
    controls: ReactNode;
    previewImage?: string;
    imageSelectionKey: string;
    price: ReactNode;
  }) => ReactNode;
}) {
  const { addItem, loading } = useCommerce();
  const { openPanel } = useShop();
  const [catalogue, setCatalogue] = useState<VariationCatalogue>();
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [fetching, setFetching] = useState(product.hasOptions || false);
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    if (!product.hasOptions) return;
    const controller = new AbortController();
    commerce<unknown>(
      `products/${product.id}/variations`,
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          if (!isVariationCatalogue(result)) {
            throw new Error("دریافت مدل‌های محصول انجام نشد؛ دوباره تلاش کنید.");
          }
          setCatalogue(result);
          setSelected(result.defaults ?? {});
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setFetching(false);
      });
    return () => controller.abort();
  }, [product.id, product.hasOptions]);
  const attributeOptions = catalogue?.attributes ?? [];
  const variations = catalogue?.variations ?? [];
  const imageAttributes = attributeOptions.filter(isImageAttribute);
  const allSelected =
    attributeOptions.length > 0 &&
    attributeOptions.every((attribute) => Boolean(selected[attribute.key]));
  const variation = allSelected
    ? variations.find((item) => matchesVariation(item, attributeOptions, selected))
    : undefined;
  const previewImage = renderLayout
    ? findVariationImage(variations, imageAttributes, selected)
    : undefined;
  const priceText = allSelected
    ? variationPriceRange(variation ? [variation] : [])
    : variationPriceRange(
        variations.filter((item) => matchesVariation(item, attributeOptions, selected)),
      );
  const priceDisplay = product.hasOptions && (
    <span aria-live="polite">
      {priceText ??
        (!catalogue && product.price > 0
          ? `از ${money(product.price, "IRT")}`
          : fetching
            ? "در حال دریافت قیمت…"
            : "قیمت در دسترس نیست")}
    </span>
  );

  function chooseAttribute(
    current: Record<string, string>,
    attribute: VariationAttribute,
    value: string,
  ) {
    const next = { ...current, [attribute.key]: value };
    if (
      value &&
      imageAttributes.includes(attribute) &&
      !variations.some((item) => matchesVariation(item, imageAttributes, next))
    ) {
      for (const { key } of imageAttributes) {
        if (key !== attribute.key) next[key] = "";
      }
    }
    return next;
  }

  const available =
    product.isInStock !== false &&
    product.isPurchasable !== false &&
    (!product.hasOptions || (variation?.in_stock && variation.purchasable));
  const controls = (
    <div className="space-y-4">
      {!renderLayout && priceDisplay && (
        <p className="text-sm">{design && "قیمت بیس "}{priceDisplay}</p>
      )}
      {product.hasOptions && fetching && (
        <p role="status" className="text-sm">
          در حال دریافت مدل‌ها…
        </p>
      )}
      {product.hasOptions &&
        attributeOptions.map((attribute) =>
          imageOptions && imageAttributes.includes(attribute) ? (
            <fieldset key={attribute.key} className={styles.imageOptions}>
              <legend className="commerce-label">{attribute.name}</legend>
              <div className={styles.imageChoices}>
                {attribute.options.map((option) => {
                  const image = findVariationImage(
                    variations,
                    imageAttributes,
                    chooseAttribute(selected, attribute, option.value),
                  );
                  const pressed = selected[attribute.key] === option.value;
                  return (
                    <button
                      type="button"
                      key={option.value}
                      aria-pressed={pressed}
                      onClick={() =>
                        setSelected((current) => chooseAttribute(current, attribute, pressed ? "" : option.value))
                      }
                    >
                      {image && <Image src={image} alt="" width={48} height={48} />}
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <label key={attribute.key} className="commerce-label">
              {attribute.name}
              <select
                className="commerce-input"
                value={selected[attribute.key] || ""}
                onChange={(event) => {
                  const value = event.target.value;
                  setSelected((current) => chooseAttribute(current, attribute, value));
                }}
              >
                <option value="">انتخاب {attribute.name}</option>
                {attribute.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ),
        )}
      <div aria-live="polite" className="empty:hidden">
        {variation && (variation.weight || !variation.in_stock || !variation.purchasable) && (
          <div className="space-y-1 text-sm">
            {variation.weight && <p>وزن مدل {variation.weight}</p>}
            {!variation.in_stock && <p className="text-[#9b5870]">این مدل ناموجود است.</p>}
            {variation.in_stock && !variation.purchasable && (
              <p className="text-[#9b5870]">این مدل قابل سفارش نیست.</p>
            )}
          </div>
        )}
        {product.hasOptions && allSelected && !variation && (
          <p className="text-sm text-[#9b5870]">این ترکیب مشخصات موجود نیست.</p>
        )}
        {catalogue && variations.length === 0 && (
          <p className="text-sm text-[#9b5870]">مدلی برای این محصول ثبت نشده است.</p>
        )}
      </div>
      <div className={`${styles.purchaseRow} ${stacked ? styles.stacked : ""}`}>
        <div className={styles.quantityGroup}><span className={styles.quantityLabel}>تعداد</span>
          <div className={styles.stepper} dir="ltr">
            <button type="button" aria-label="کاهش تعداد" disabled={quantity <= 1 || adding} onClick={() => setQuantity(value => Math.max(1, value - 1))}><Minus size={15} /></button>
            <input aria-label="تعداد محصول" type="number" inputMode="numeric" min={1} max={99} step={1} value={quantity} disabled={adding} onChange={event => setQuantity(Math.max(1, Math.min(99, Math.trunc(Number(event.target.value)) || 1)))} />
            <button type="button" aria-label="افزایش تعداد" disabled={quantity >= 99 || adding} onClick={() => setQuantity(value => Math.min(99, value + 1))}><Plus size={15} /></button>
          </div>
        </div>
      {beforeAdd}
      <button
        type="button"
        className={`commerce-button ${styles.addButton}`}
        disabled={loading || fetching || adding || !available}
        onClick={async () => {
          if (!available) return;
          const price = variation
            ? toToman(variation.price, variation.currency)
            : product.price;
          const item: CartItem = {
            id: product.id,
            variation_id: variation?.id,
            quantity,
            name: product.name,
            image: variation?.image || product.image,
            price,
            attributes: variation ? selected : undefined,
            variation_label: variation
              ? attributeOptions
                  .map(
                    (attribute) =>
                      `${attribute.name}: ${attribute.options.find((option) => option.value === selected[attribute.key])?.label || selected[attribute.key]}`,
                  )
                  .join(" · ")
              : undefined,
          };
          if (design) {
            setAdding(true);
            setError("");
            try {
              const snapshot = structuredClone({
                ...design,
                version: 1 as const,
              });
              const prepared = await commerce<{ item: CartItem }>(
                "designs/prepare",
                cartPayload({ ...item, design: snapshot }),
              );
              addItem(prepared.item);
            } catch (reason) {
              const failure = reason as Error & { status?: number };
              if (![404, 502, 503].includes(failure.status || 0)) {
                setError(failure.message);
                return;
              }
              // Keep the draft in the cart while the shop's price is unverified.
              const snapshot = structuredClone({
                ...design,
                version: 1 as const,
              });
              addItem({
                ...item,
                design: snapshot,
                design_pending: true,
                price:
                  item.price +
                  snapshot.charms.reduce(
                    (sum, charm) => sum + (charm.charm.price ?? 0),
                    0,
                  ),
              });
            } finally {
              setAdding(false);
            }
          } else addItem(item);
          onAdded?.();
          openPanel("cart");
        }}
      >
        {adding
          ? "در حال بررسی طرح…"
          : loading
            ? "در حال آماده‌سازی…"
            : product.isInStock === false
              ? "در حال حاضر ناموجود"
              : design
                ? "افزودن طرح به سبد خرید"
                : "افزودن به سبد خرید"}
      </button></div>
      {error && (
        <p role="alert" className="commerce-error">
          {error}
        </p>
      )}
    </div>
  );
  if (!renderLayout) return controls;

  const imageSelectionKey = JSON.stringify(
    imageAttributes.map(({ key }) => selected[key] || ""),
  );
  return renderLayout({ controls, previewImage, imageSelectionKey, price: priceDisplay });
}
