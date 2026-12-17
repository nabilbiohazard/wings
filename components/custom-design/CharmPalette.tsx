"use client";

import { useId, useMemo, useState } from "react";
import { Search, X, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { PaletteCharm, type CharmData } from "./Charm";
import styles from "./builder-studio.module.css";
import { CharmCategoryMenu } from "./CharmCategoryMenu";

const PAGE_SIZE = 12;

function normalize(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replaceAll("ي", "ی")
    .replaceAll("ك", "ک")
    .replaceAll("‌", " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface CharmPaletteProps {
  mobileFilters?: boolean;
  singleCharm?: boolean;
  charms: CharmData[];
  selectedCharmId?: string;
  counts: Record<string, number>;
  onSelect: (charm: CharmData) => void;
  onAdd: (charm: CharmData) => void;
  loading?: boolean;
  error?: string;
}

export function CharmPalette({
  charms,
  selectedCharmId,
  counts,
  onSelect,
  onAdd,
  loading = false,
  error = "",
  singleCharm = false,
  mobileFilters = false,
}: CharmPaletteProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("همه");
  const [sort, setSort] = useState("default");
  const [page, setPage] = useState(1);
  const searchId = useId();

  const categories = useMemo(
    () => ["همه", ...new Set(charms.map((item) => item.category ?? "سایر"))],
    [charms],
  );

  const filtered = useMemo(() => {
    const terms = normalize(search).split(" ").filter(Boolean);
    const grouped = new Map<string, CharmData[]>();
    for (const charm of charms) {
      const key = charm.colorChoice ? `colors-${charm.colorChoice.parentId}` : charm.id;
      const group = grouped.get(key);
      if (group) group.push(charm);
      else grouped.set(key, [charm]);
    }
    const result = [...grouped].filter(([, [charm, ...colors]]) => {
      if (category !== "همه" && (charm.category ?? "سایر") !== category) {
        return false;
      }

      const text = normalize(
        [
          charm.name,
          charm.id.replaceAll("-", " "),
          charm.category,
          ...(charm.keywords ?? []),
          ...colors.flatMap((variant) => [variant.name, variant.id.replaceAll("-", " ")]),
        ]
          .filter(Boolean)
          .join(" "),
      );

      return terms.every((term) => text.includes(term));
    });

    if (sort !== "default") {
      result.sort(([, [a]], [, [b]]) => {
        const comparison = (a.colorChoice?.name ?? a.name).localeCompare(
          b.colorChoice?.name ?? b.name, "fa", { numeric: true },
        );
        return sort === "asc" ? comparison : -comparison;
      });
    }

    return result;
  }, [charms, search, category, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  function resetFilters() {
    setSearch("");
    setCategory("همه");
    setSort("default");
    setPage(1);
  }

  function changePage(next: number) {
    setPage(Math.max(1, Math.min(next, pageCount)));
  }

  return (
    <div className={styles.palette}>
      <div className={styles.paletteFilters}>
        <div className={styles.paletteTitle} data-palette-title>
          <span className={styles.paletteEyebrow}>
            <Sparkles size={14} /> THE CHARM COLLECTION
          </span>
          <h2>کدام چارم شبیه توست؟</h2>
          <p>
            {singleCharm
              ? "این مدل فقط یک چارم در پایین محصول دارد؛ انتخاب جدید جایگزین قبلی می‌شود."
              : "«افزودن» برای چیدمان خودکار؛ تصویر چارم برای انتخاب جای دلخواه."}
          </p>
        </div>

        <div data-mobile-palette-controls={mobileFilters || undefined}>
          <label
            className={styles.searchBox}
            htmlFor={searchId}
            data-mobile-search={mobileFilters || undefined}
          >
            <Search size={18} aria-hidden="true" />
            <input
              id={searchId}
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={
                mobileFilters ? "جست‌وجوی چارم…" : "جست‌وجوی نام یا موضوع..."
              }
              aria-label="جست‌وجوی چارم"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="پاک کردن جست‌وجو"
              >
                <X size={17} />
              </button>
            )}
          </label>
          {mobileFilters && (
            <CharmCategoryMenu
              categories={categories}
              value={category}
              onChange={(value) => {
                setCategory(value);
                setPage(1);
              }}
            />
          )}
        </div>

        {!mobileFilters && (
          <div
            className={styles.categories}
            data-charm-categories
            role="group"
            aria-label="دسته‌بندی چارم‌ها"
          >
            {categories.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={category === name}
                className={category === name ? styles.categoryActive : ""}
                onClick={() => {
                  setCategory(name);
                  setPage(1);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        )}

        {!mobileFilters && (
          <div className={styles.filterMeta} data-palette-meta>
            <span>{filtered.length.toLocaleString("fa-IR")} چارم</span>
            <select
              value={sort}
              aria-label="مرتب‌سازی چارم‌ها"
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
            >
              <option value="default">ترتیب پیش‌فرض</option>
              <option value="asc">نام: الف تا ی</option>
              <option value="desc">نام: ی تا الف</option>
            </select>
          </div>
        )}
      </div>

      <div className={styles.paletteResults}>
        {loading && (
          <div role="status" className={styles.paletteLoading}>
            <p>داریم انتخاب‌های قشنگت را آماده می‌کنیم…</p>
            <div aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => (
                <span key={index} />
              ))}
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="commerce-error">
            {error}
          </p>
        )}
        <div className={styles.charmGrid} data-charm-grid>
          {visible.map(([key, choices]) => (
            <PaletteCharm
              singleCharm={singleCharm}
              key={key}
              choices={choices}
              selectedCharmId={selectedCharmId}
              counts={counts}
              onSelect={onSelect}
              onAdd={onAdd}
            />
          ))}
        </div>

        {!loading && !error && !visible.length && (
          <div className={styles.noResults}>
            <p>
              {charms.length
                ? "چارمی با این مشخصات پیدا نشد."
                : "هنوز محصول منتشرشده‌ای در دستهٔ چارم وجود ندارد."}
            </p>
            <button type="button" onClick={resetFilters}>
              نمایش همهٔ چارم‌ها
            </button>
          </div>
        )}

        {pageCount > 1 && (
          <nav className={styles.pagination} aria-label="صفحه‌های چارم‌ها">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => changePage(currentPage - 1)}
              aria-label="صفحهٔ قبلی"
            >
              <ChevronRight size={18} />
            </button>
            <span>
              {currentPage.toLocaleString("fa-IR")} از{" "}
              {pageCount.toLocaleString("fa-IR")}
            </span>
            <button
              type="button"
              disabled={currentPage === pageCount}
              onClick={() => changePage(currentPage + 1)}
              aria-label="صفحهٔ بعدی"
            >
              <ChevronLeft size={18} />
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
