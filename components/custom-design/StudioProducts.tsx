"use client";

import { useState } from "react";
import Image from "next/image";
import { Check, Search, Gem } from "lucide-react";
import type { DesignProduct } from "@/lib/design-products";
import { designRules } from "@/lib/design-rules";
import { persianNumber } from "@/lib/products";
import styles from "./studio-wizard.module.css";

const categories = [
  { id: "all", label: "همه" },
  { id: "bracelet", label: "دستبند" },
  { id: "necklace", label: "گردنبند" },
  { id: "earring", label: "گوشواره" },
] as const;

type CategoryId = (typeof categories)[number]["id"];

function baseCategory(
  product: DesignProduct,
): Exclude<CategoryId, "all"> | undefined {
  const { kind } = designRules(product);
  if (kind === "bracelet" || kind === "necklace") return kind;

  const labels = [
    product.name,
    product.category,
    ...(product.categories ?? []).flatMap(({ name, slug }) => [name, slug]),
  ];
  return labels.some((label) => /گوش[\s\u200c_-]*واره|earring/i.test(label))
    ? "earring"
    : undefined;
}

export function StudioProducts({
  products,
  selected,
  failed,
  onSelect,
}: {
  products: DesignProduct[];
  selected: DesignProduct | null;
  failed: boolean;
  onSelect: (product: DesignProduct) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId>("all");
  const normalize = (value: string) =>
    value.normalize("NFKC").replace(/ي/g, "ی").replace(/ك/g, "ک").toLowerCase();
  const search = normalize(query);
  const visible = products
    .map((product) => ({
      product,
      image: product.productImage ?? product.image,
      kind: baseCategory(product),
    }))
    .filter(
      ({ product, kind }) =>
        (category === "all" || kind === category) &&
        normalize(product.name).includes(search),
    );
  return (
    <div className={styles.products}>
      <div className={styles.productFilters}>
        <label className={styles.search}>
          <Search size={17} />
          <input
            aria-label="جست‌وجوی محصول"
            placeholder="دنبال چه محصولی می‌گردی؟"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div
          className={styles.categories}
          aria-label="دسته‌بندی محصولات"
          role="group"
        >
          {categories.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={category === id}
              onClick={() => setCategory(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.productScroll}>
        <div className={styles.productGrid}>
          {visible.map(({ product, image, kind }) => (
            <button
              key={product.id}
              type="button"
              className={styles.productCard}
              aria-label={`انتخاب ${product.name}`}
              aria-pressed={selected?.id === product.id}
              onClick={() => onSelect(product)}
            >
              <div className={styles.productImage}>
                {image ? (
                  <Image
                    src={image}
                    alt=""
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 45vw, 280px"
                    className="object-contain"
                  />
                ) : (
                  <Gem size={44} strokeWidth={1} />
                )}
                {selected?.id === product.id && (
                  <span className={styles.selectedBadge}>
                    <Check size={16} /> انتخاب تو
                  </span>
                )}
              </div>
              <div className={styles.productInfo}>
                {kind && (
                  <small>{categories.find(({ id }) => id === kind)?.label}</small>
                )}
                <h2>{product.name}</h2>
                <strong>
                  {persianNumber(product.price)} <small>تومان</small>
                </strong>
              </div>
            </button>
          ))}
        </div>
        {!visible.length && (
          <div className={styles.empty}>
            <Gem size={36} strokeWidth={1} />
            <h2>{failed ? "محصولات دریافت نشدند" : "محصولی پیدا نشد"}</h2>
            <p>
              {failed
                ? "دوباره تلاش کن تا محصولات فروشگاه را دریافت کنیم."
                : "جست‌وجو یا دسته‌بندی را تغییر بده."}
            </p>
            <button
              type="button"
              onClick={() =>
                failed
                  ? window.location.reload()
                  : (setQuery(""), setCategory("all"))
              }
            >
              {failed ? "تلاش دوباره" : "نمایش همه"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
