"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { useDraggable } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import styles from "./builder-studio.module.css";
import { persianNumber } from "@/lib/products";

export interface CharmData {
  id: string;
  name: string;
  image: string;
  price?: number;
  category?: string;
  keywords?: string[];
  attachment?: { x: number; y: number };
  product_id?: number;
  parentProductId?: number;
  available?: boolean;
  middleCharm?: boolean;
  colorChoice?: { parentId: number; name: string; color: string };
}

interface PaletteCharmProps {
  singleCharm?: boolean;
  choices: CharmData[];
  selectedCharmId?: string;
  counts: Record<string, number>;
  onSelect: (charm: CharmData) => void;
  onAdd: (charm: CharmData) => void;
}

const compactPriceFormatter = new Intl.NumberFormat("en-US", {
  useGrouping: false,
  maximumFractionDigits: 3,
});

function compactPrice(price: number) {
  return `${compactPriceFormatter.format(price / 1000)} t`;
}

function ColorAddButton({
  charm,
  color,
  showPrice,
  onAdd,
}: {
  charm: CharmData;
  color: string;
  showPrice: boolean;
  onAdd: () => void;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: `palette-color-${charm.id}`,
    data: { type: "palette" as const, charm },
    disabled: charm.available === false,
  });
  const tone = /طلایی|gold/i.test(color)
    ? "gold"
    : /نقره|silver/i.test(color)
      ? "silver"
      : undefined;
  const amount = showPrice ? charm.price : undefined;
  const price = amount !== undefined
    ? `${persianNumber(amount)} تومان`
    : undefined;

  return (
    <button
      type="button"
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      data-tone={tone}
      aria-label={[`افزودن ${charm.colorChoice?.name ?? charm.name}`, color, price]
        .filter(Boolean)
        .join("، ")}
      title={price ? `${color} · ${price}` : color}
      disabled={charm.available === false}
      onClick={onAdd}
    >
      <span className={styles.colorLabel}>{color}</span>
      {amount !== undefined && (
        <>
          <small className={styles.fullOptionPrice}>{price}</small>
          <small className={styles.compactOptionPrice} dir="ltr">
            {compactPrice(amount)}
          </small>
        </>
      )}
    </button>
  );
}

export function PaletteCharm({
  choices,
  selectedCharmId,
  counts,
  onSelect,
  onAdd,
  singleCharm = false,
}: PaletteCharmProps) {
  const [previewId, setPreviewId] = useState<string>();
  const [colorChoicesOpen, setColorChoicesOpen] = useState(false);
  const colorChoicesId = useId();
  const colorToggleRef = useRef<HTMLButtonElement>(null);
  const charm =
    choices.find((item) => item.id === selectedCharmId) ??
    choices.find((item) => item.id === previewId) ??
    choices.find((item) => item.available !== false) ??
    choices[0];
  const hasColors = choices.length === 2 && choices.every((item) => item.colorChoice);
  const name = hasColors ? (charm.colorChoice?.name ?? charm.name) : charm.name;
  const showColorPrices = hasColors && choices.some((item) => item.price !== charm.price);
  const count = choices.reduce((total, item) => total + (counts[item.id] ?? 0), 0);
  const selected = selectedCharmId === charm.id;
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${charm.id}`,
    data: { type: "palette" as const, charm },
    disabled: charm.available === false,
  });

  function closeColorChoices() {
    setColorChoicesOpen(false);
    colorToggleRef.current?.focus({ preventScroll: true });
  }

  return (
    <article className={styles.charmItem}>
      <div
        ref={setNodeRef}
        className={`${styles.charmCard} ${
          selected ? styles.charmCardSelected : ""
        } ${isDragging ? styles.charmCardDragging : ""}`}
      >
        {count > 0 && (
          <span className={styles.countBadge}>
            {count.toLocaleString("fa-IR")} عدد
          </span>
        )}
        {charm.price !== undefined && (
          <div className={styles.mobilePrice} title={`${persianNumber(charm.price)} تومان`}>
            <span dir="ltr" aria-hidden="true">{compactPrice(charm.price)}</span>
            <span className="sr-only">{persianNumber(charm.price)} تومان</span>
          </div>
        )}

        <button
          type="button"
          {...attributes}
          disabled={charm.available === false}
          {...listeners}
          className={styles.charmDragHandle}
          onClick={() => onSelect(charm)}
          aria-label={
            singleCharm
              ? `انتخاب ${charm.name} برای جایگاه ثابت`
              : `انتخاب جای ${charm.name} روی محصول؛ برای کشیدن تصویر را نگه دار`
          }
          aria-pressed={selected}
        >
          <div className={styles.charmImage} data-charm-image>
            {charm.image ? (
              <Image
                src={charm.image}
                alt={charm.name}
                fill
                unoptimized
                draggable={false}
                sizes="(max-width: 1023px) 90px, 110px"
                className="pointer-events-none select-none object-contain"
              />
            ) : (
              <span className="text-xs text-[#8b777d]">تصویر ثبت نشده</span>
            )}
          </div>
        </button>

        <h3 title={name}>{name}</h3>

        {!showColorPrices && charm.price !== undefined && (
          <p className={styles.charmPrice}>
            {persianNumber(charm.price)} تومان
          </p>
        )}
      </div>
      {hasColors ? (
        <>
          <button
            type="button"
            ref={colorToggleRef}
            className={styles.mobileColorToggle}
            aria-label={`افزودن ${name}؛ انتخاب رنگ`}
            aria-controls={colorChoicesId}
            aria-expanded={colorChoicesOpen}
            onClick={() => setColorChoicesOpen((open) => !open)}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
          <div
            id={colorChoicesId}
            className={styles.colorActions}
            role="group"
            aria-label={`افزودن ${name} بر اساس رنگ`}
            onKeyDown={(event) => {
              if (event.key === "Escape" && colorChoicesOpen) {
                event.stopPropagation();
                closeColorChoices();
              }
            }}
          >
            {choices.map((item) => (
              <ColorAddButton
                key={item.id}
                charm={item}
                color={item.colorChoice?.color ?? item.name}
                showPrice={showColorPrices}
                onAdd={() => {
                  setPreviewId(item.id);
                  if (colorChoicesOpen) closeColorChoices();
                  onAdd(item);
                }}
              />
            ))}
          </div>
        </>
      ) : (
        <div className={styles.cardActions}>
          <button
            type="button"
            className={styles.addButton}
            disabled={charm.available === false}
            onClick={() => onAdd(charm)}
            aria-label={`افزودن ${charm.name}`}
          >
            <Plus size={15} />
            <span>
              {charm.available === false
                ? "غیرقابل سفارش"
                : singleCharm
                  ? count
                    ? "انتخاب فعلی"
                    : "انتخاب چارم"
                  : "افزودن"}
            </span>
          </button>
        </div>
      )}
    </article>
  );
}
