"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import { A11y, Keyboard, Mousewheel, Pagination } from "swiper/modules";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import "swiper/css/pagination";
import styles from "./new-arrivals.module.css";

import { homeProductCategories, persianNumber } from "@/lib/products";
import type { Product } from "@/lib/types";
import { ProductCard } from "../product-card";
import { Icon } from "../icon";
import { Reveal } from "../reveal";
import { useShop, useShopProducts } from "../shop-provider";

type CategoryResult = {
  category: string;
  products: Product[] | null;
};

const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function NewArrivals() {
  const { category, setCategory } = useShop();
  const { products, productsLoading, productsError } = useShopProducts();
  const slider = useRef<SwiperInstance | null>(null);
  // Keep SSR and the first hydration render identical before reading slider edges.
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    clientSnapshot,
    serverSnapshot,
  );
  const [edges, setEdges] = useState({ beginning: true, end: true });
  const [categoryResult, setCategoryResult] = useState<CategoryResult | null>(null);
  const activeCategory = homeProductCategories.find(({ id }) => id === category)?.id ?? "all";
  const showAll = activeCategory === "all";
  const result = categoryResult?.category === activeCategory ? categoryResult : null;
  const loading = showAll ? productsLoading : result === null;
  const failed = showAll ? productsError : result?.products === null;
  const selectedProducts = showAll ? products.slice(0, 7) : result?.products ?? [];

  useEffect(() => {
    if (activeCategory === "all") return;

    const controller = new AbortController();
    fetch(`/api/woo/products?category=${activeCategory}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load category products");
        const data = await response.json();
        if (!data.success || !Array.isArray(data.products)) {
          throw new Error("Invalid category products response");
        }
        if (!controller.signal.aborted) {
          setCategoryResult({
            category: activeCategory,
            products: (data.products as Product[]).filter((product) => product.isInStock !== false),
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCategoryResult({ category: activeCategory, products: null });
        }
      });

    return () => controller.abort();
  }, [activeCategory]);

  function selectCategory(next: string) {
    if (next === activeCategory) return;
    setCategoryResult(null);
    setCategory(next);
  }

  function updateNavigation(instance: SwiperInstance) {
    setEdges({
      beginning: instance.isBeginning,
      end: instance.isEnd || instance.isLocked,
    });
  }

  return (
    <section
      id="new-arrivals"
      dir="rtl"
      className={`${styles.section} w-full scroll-mt-28 py-16 sm:py-20 lg:py-24`}
      aria-labelledby="arrivals-heading"
    >
      <div className={`mx-auto w-full site-container ${styles.container}`}>
        <Reveal>
          <div className={`${styles.controls} ${styles.editHeading}`}>
            <div className={styles.editCopy}>
              <p
                className={styles.eyebrow}
                lang="en"
                dir="ltr"
              >
                THE WINGS EDIT
              </p>
              <h2
                id="arrivals-heading"
                className={styles.title}
              >
                انتخاب‌های <span>این روزها</span>
              </h2>
              <p className={styles.description}>
                جزئیاتی تازه، برای حال‌وهوای هر روزت.
              </p>
            </div>
            <div className={styles.editArtwork}>
              <span className={styles.editionLabel} lang="en" dir="ltr">CURATED BY WINGS</span>
              <span className={`font-serif ${styles.editWord}`} aria-hidden="true" dir="ltr">Edit</span>
            <Link
              href="/shop"
              className={styles.shopLink}
            >
              همه محصولات <Icon name="arrow" size={17} />
            </Link>
            </div>
          </div>

          <div className={`${styles.controls} ${styles.toolbar}`}>
            <div
              className={styles.filters}
              role="group"
              aria-label="دسته‌بندی محصولات"
            >
              {homeProductCategories.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => selectCategory(filter.id)}
                  aria-pressed={activeCategory === filter.id}
                  aria-controls="arrivals-products"
                  className={styles.filter}
                >
                  {filter.name}
                </button>
              ))}
            </div>
            <div className="flex w-full items-center justify-between gap-5 sm:w-auto">
              <p className={styles.resultCount} role="status">
                {loading
                  ? "در حال دریافت محصولات…"
                  : !failed && `${persianNumber(selectedProducts.length)} انتخاب برای تو`}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="محصولات قبلی"
                  aria-controls="arrivals-products"
                  disabled={!hydrated || loading || selectedProducts.length === 0 || edges.beginning}
                  onClick={() => slider.current?.slidePrev()}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-pink-200 bg-white text-pink-900 transition-colors hover:bg-pink-300 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-25 disabled:hover:bg-white"
                >
                  <Icon name="arrow" size={17} className="rotate-180" />
                </button>
                <button
                  type="button"
                  aria-label="محصولات بعدی"
                  aria-controls="arrivals-products"
                  disabled={!hydrated || loading || selectedProducts.length === 0 || edges.end}
                  onClick={() => slider.current?.slideNext()}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-pink-200 bg-pink-100 text-pink-900 transition-colors hover:bg-pink-300 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-25 disabled:hover:bg-pink-100"
                >
                  <Icon name="arrow" size={17} />
                </button>
              </div>
            </div>
          </div>

          <div id="arrivals-products" aria-busy={loading}>
            {loading ? (
              <div
                className="grid auto-cols-[78%] grid-flow-col gap-4 overflow-hidden sm:auto-cols-[36%] lg:auto-cols-[28%] xl:auto-cols-[23%] 2xl:auto-cols-[19%]"
                aria-hidden="true"
              >
                {Array.from({ length: 7 }, (_, index) => (
                  <div
                    key={index}
                    className="rounded-2xl border border-pink-200/60 bg-white p-2 motion-safe:animate-pulse"
                  >
                    <div className="aspect-[4/5] rounded-xl bg-pink-100" />
                    <div className="m-3 h-3 w-2/3 rounded bg-black/5" />
                    <div className="m-3 h-4 w-1/2 rounded bg-black/5" />
                  </div>
                ))}
              </div>
            ) : failed || selectedProducts.length === 0 ? (
              <p role="status" className="mb-5 text-sm leading-7 text-[#e8b9c7]">
                {failed
                  ? "دریافت محصولات از فروشگاه ممکن نشد."
                  : "فعلاً محصولی در این دسته نیست."}
              </p>
            ) : (
              <Swiper
                key={activeCategory}
                dir="rtl"
                modules={[A11y, Keyboard, Mousewheel, Pagination]}
                mousewheel={{ forceToAxis: true, releaseOnEdges: true }}
                pagination={{ clickable: true, bulletElement: "button" }}
                grabCursor
                keyboard={{ enabled: true, onlyInViewport: true }}
                a11y={{
                  prevSlideMessage: "محصول قبلی",
                  nextSlideMessage: "محصول بعدی",
                  slideLabelMessage: "کارت {{index}} از {{slidesLength}}",
                  paginationBulletMessage: "رفتن به بخش {{index}} محصولات",
                }}
                spaceBetween={14}
                slidesPerView={1.25}
                watchOverflow
                onSwiper={(instance) => {
                  slider.current = instance;
                  updateNavigation(instance);
                }}
                onSlideChange={updateNavigation}
                onResize={updateNavigation}
                onLock={updateNavigation}
                onUnlock={updateNavigation}
                breakpoints={{
                  480: { slidesPerView: 2.2 },
                  640: { slidesPerView: 2.65, spaceBetween: 16 },
                  1024: { slidesPerView: 3.4, spaceBetween: 20 },
                  1280: { slidesPerView: 4.25 },
                  1536: { slidesPerView: 5.25 },
                }}
                className={`${styles.carousel} !pt-2 !pb-2`}
              >
                {selectedProducts.map((product) => (
                  <SwiperSlide key={product.id} className="!h-auto">
                    <ProductCard
                      theme="plum"
                      product={product}
                      sizes="(min-width: 1536px) 330px, (min-width: 1280px) 24vw, (min-width: 1024px) 30vw, (min-width: 640px) 38vw, (min-width: 480px) 45vw, 80vw"
                    />
                  </SwiperSlide>
                ))}
                <SwiperSlide className="!h-auto max-sm:hidden!">
                  <Link
                    href="/shop"
                    className={`group ${styles.moreCard}`}
                  >
                    <span className="mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-[#f2c4d7] text-[#38212e] transition-transform group-hover:-translate-x-2 motion-reduce:transform-none">
                      <Icon name="arrow" size={30} />
                    </span>
                    <span className="text-2xl font-medium">
                      هنوز ادامه داره…
                    </span>
                    <span className="mt-4 text-sm leading-7 text-[#d7bdc9]">
                      انتخاب بعدی‌ات شاید همین‌جا باشد.
                    </span>
                    <span className="mt-8 rounded-full bg-pink-950 px-6 py-3 text-sm text-white">
                      مشاهده همه محصولات
                    </span>
                  </Link>
                </SwiperSlide>
              </Swiper>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
