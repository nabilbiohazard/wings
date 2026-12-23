"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { HeaderBackdrop } from "@/components/header-backdrop";
import { cartKey, money, type CartItem } from "@/lib/commerce-types";
import { SavedDesignPreview } from "../custom-design/SavedDesignPreview";
import { useCommerce } from "./provider";

const payment = {
  card: "6221061222038228",
  holder: "سما ناصری",
  phone: "09376080574",
  whatsapp: "https://wa.me/989376080574",
};

const postCost = 150_000;
const shippingOptions = [
  { id: "post", label: "ارسال با پست", detail: money(postCost, "IRT") },
  { id: "courier", label: "ارسال با پیک", detail: "پرداخت جداگانه طبق کرایهٔ پیک" },
] as const;

function OrderItem({ item }: { item: CartItem }) {
  const design = item.design;
  const charms = new Map<string, { name: string; quantity: number }>();
  for (const { charm } of design?.charms ?? []) {
    const existing = charms.get(charm.id);
    if (existing) existing.quantity += 1;
    else charms.set(charm.id, { name: charm.name, quantity: 1 });
  }

  return (
    <li className={`gap-4 rounded-2xl border border-[#eee3e5] bg-white p-3 sm:p-4 ${
      design ? "grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "flex items-start"
    }`}>
      {design ? (
        <div
          role="img"
          aria-label="پیش‌نمایش طرح"
          className="grid place-items-center rounded-xl border border-[#f0e3e6] bg-[#fbf6f7] p-3"
        >
          <div className="w-full max-w-60">
            <SavedDesignPreview design={design} fit />
          </div>
        </div>
      ) : item.image && (
        <div className="relative size-16 shrink-0 rounded-xl bg-[#fbf6f7] sm:size-20">
          <Image
            src={item.image}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 639px) 64px, 80px"
            className="rounded-xl object-contain p-1"
          />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col px-1 py-1">
        <h3 className="wrap-break-word text-base leading-7 font-semibold text-[#38292e]">
          {design && <span className="me-1 text-sm font-medium text-[#79465a]">بیس</span>}{" "}
          {design?.product.name || item.name}
        </h3>
        {item.variation_label && (
          <p className="mt-1 wrap-break-word text-xs text-[#725c65]">{item.variation_label}</p>
        )}
        {charms.size > 0 && (
          <div className="mt-3 mb-4">
            <h4 className="mb-2 text-xs font-medium text-[#725c65]">چارم‌های انتخاب‌شده</h4>
            <ul className="flex flex-wrap gap-2" role="list">
              {Array.from(charms, ([id, { name, quantity }]) => (
                <li
                  key={id}
                  className="inline-flex max-w-full items-center gap-2 rounded-lg border border-[#eee3e5] bg-[#faf5f7] px-2.5 py-1.5 text-xs leading-5 text-[#49313e]"
                >
                  <span className="min-w-0 wrap-break-word">{name}</span>
                  {quantity > 1 && (
                    <bdi dir="ltr" className="shrink-0 rounded-md bg-[#efdee6] px-1.5 font-semibold">
                      ×{quantity.toLocaleString("fa-IR")}
                    </bdi>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-auto pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eee3e5] pt-3 text-sm">
            <span className="text-xs text-[#725c65]">
              تعداد {item.quantity.toLocaleString("fa-IR")}
            </span>
            <strong className="font-semibold text-[#49313e]">
              {item.design_pending
                ? "قیمت در انتظار تأیید فروشگاه"
                : money(item.price * item.quantity, "IRT")}
            </strong>
          </div>
        </div>
      </div>
    </li>
  );
}

export function Checkout() {
  const { cart, loading } = useCommerce();
  const [shipping, setShipping] = useState<(typeof shippingOptions)[number]["id"]>("post");
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const hasPendingPrice = cart.some((item) => item.design_pending);
  const hasDesign = cart.some((item) => item.design);
  const shipsByPost = shipping === "post";
  const payable = money(subtotal + (shipsByPost ? postCost : 0), "IRT");
  const shippingMessage = shipsByPost
    ? `ارسال با پست (${money(postCost, "IRT")})`
    : "ارسال با پیک (پرداخت جداگانه طبق کرایهٔ پیک)";
  const whatsappMessage = hasPendingPrice
    ? `سلام، برای تأیید قیمت سفارشم پیام می‌فرستم. روش ارسال: ${shippingMessage}.`
    : `سلام، برای هماهنگی سفارشم پیام می‌فرستم. روش ارسال: ${shippingMessage}. مبلغ کارت‌به‌کارت: ${payable}.`;

  return (
    <main className="commerce-page min-h-screen pb-20" dir="rtl">
      <HeaderBackdrop />
      <div className="site-container py-10">
        <h1 className="mb-6 text-3xl font-medium">ثبت سفارش</h1>
        {loading ? (
          <p role="status" className="commerce-panel">
            در حال دریافت سبد خرید…
          </p>
        ) : !cart.length ? (
          <section className="commerce-panel space-y-5 text-center">
            <p>سبد خرید شما خالی است.</p>
            <Link href="/shop" className="commerce-button">
              رفتن به فروشگاه
            </Link>
          </section>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <section className="commerce-panel min-w-0" aria-labelledby="checkout-summary">
              <h2 id="checkout-summary" className="mb-4 text-xl font-semibold text-[#38292e]">
                خلاصه سفارش
              </h2>
              <ul className="space-y-3" role="list">
                {cart.map((item) => (
                  <OrderItem key={cartKey(item)} item={item} />
                ))}
              </ul>
              <div className="mt-5 space-y-4 border-t border-[#eee3e5] pt-5">
                <fieldset className="min-w-0">
                  <legend className="mb-2 text-sm font-medium">روش ارسال</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {shippingOptions.map(({ id, label, detail }) => (
                      <label key={id} className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#eee3e5] p-3 text-sm has-checked:border-[#9b5870] has-checked:bg-[#faf5f3]">
                        <input
                          className="mt-1 shrink-0 accent-[#9b5870]"
                          type="radio"
                          name="shipping-method"
                          value={id}
                          checked={shipping === id}
                          onChange={() => setShipping(id)}
                        />
                        <span className="space-y-1">
                          <span className="block font-medium">{label}</span>
                          <span className="block text-xs text-[#79465a]">{detail}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <dl className="space-y-2 rounded-xl bg-[#faf5f3] p-4 text-sm" aria-live="polite">
                  {!hasPendingPrice && (
                    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                      <dt>جمع کالاها</dt>
                      <dd>{money(subtotal, "IRT")}</dd>
                    </div>
                  )}
                  <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                    <dt>هزینهٔ ارسال</dt>
                    <dd>{shipsByPost ? money(postCost, "IRT") : "طبق کرایهٔ پیک، جداگانه"}</dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-[#eee3e5] pt-2 font-medium">
                    <dt>مبلغ کارت‌به‌کارت</dt>
                    <dd>{hasPendingPrice ? "پس از تأیید قیمت سفارش" : payable}</dd>
                  </div>
                </dl>
              </div>
            </section>
            <section className="commerce-panel space-y-4" aria-labelledby="checkout-payment">
              <h2 id="checkout-payment" className="text-lg font-medium">
                پرداخت کارت‌به‌کارت
              </h2>
              <p className="text-sm leading-7">
                {hasPendingPrice
                  ? "برای تأیید مبلغ سفارش، در واتس‌اپ پیام بدهید. پس از تأیید، مبلغ را به شمارهٔ کارت زیر واریز کنید و رسید را در همان گفتگو بفرستید."
                  : "مبلغ کارت‌به‌کارت را به شمارهٔ کارت زیر واریز کنید و رسید را در واتس‌اپ بفرستید."}
                {hasDesign && " برای هماهنگی چیدمان چارم‌ها، تصویر طرح را هم بفرستید."}
              </p>
              <Link href="/terms" className="inline-block text-sm text-[#79465a] underline underline-offset-4">
                قوانین و مقررات خرید
              </Link>
              <dl className="space-y-2 rounded-xl bg-[#faf5f3] p-4 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <dt>شماره کارت</dt>
                  <dd dir="ltr" className="font-medium tabular-nums">
                    {payment.card}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt>به نام</dt>
                  <dd>{payment.holder}</dd>
                </div>
              </dl>
              <a
                className="commerce-button w-full flex-wrap"
                href={`${payment.whatsapp}?text=${encodeURIComponent(whatsappMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                هماهنگی در واتس‌اپ <bdi dir="ltr">{payment.phone}</bdi>
              </a>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
