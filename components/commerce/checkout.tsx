"use client";

import Link from "next/link";
import { useState } from "react";
import { HeaderBackdrop } from "@/components/header-backdrop";
import { cartKey, money } from "@/lib/commerce-types";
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
            <section className="commerce-panel" aria-labelledby="checkout-summary">
              <h2 id="checkout-summary" className="text-lg font-medium">
                خلاصه سفارش
              </h2>
              <ul className="divide-y divide-[#eee3e5]">
                {cart.map((item) => (
                  <li key={cartKey(item)} className="flex items-start gap-4 py-4">
                    {item.design && (
                      <div className="w-20 shrink-0 sm:w-24">
                        <SavedDesignPreview design={item.design} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-2">
                      <h3 className="text-sm font-medium wrap-break-word">
                        {item.design && <span className="me-2 text-[#79465a]">بیس</span>}{" "}
                        {item.design?.product.name || item.name}
                      </h3>
                      {item.variation_label && (
                        <p className="text-xs text-[#8b777d]">{item.variation_label}</p>
                      )}
                      {item.design && (
                        <div className="space-y-1 text-sm">
                          <h4>چارم‌های انتخاب‌شده</h4>
                          <ul className="list-disc space-y-1 ps-4 marker:text-[#9b5870]">
                            {item.design.charms.map(({ instanceId, charm }) => (
                              <li key={instanceId}>{charm.name}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
                        <span>تعداد {item.quantity.toLocaleString("fa-IR")}</span>
                        <span>
                          {item.design_pending
                            ? "قیمت در انتظار تأیید فروشگاه"
                            : money(item.price * item.quantity, "IRT")}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="space-y-4 border-t border-[#eee3e5] pt-4">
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
