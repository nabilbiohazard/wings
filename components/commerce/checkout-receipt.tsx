"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { HeaderBackdrop } from "@/components/header-backdrop";
import { commerce } from "@/lib/commerce-client";
import {
  cartSignature,
  checkoutApi,
  readPendingOrder,
  receiptQuoteId,
  savePendingOrder,
  type PaymentOrder,
  type PaymentResult,
} from "./checkout-session";
import { useCommerce } from "./provider";

type Receipt = { quoteId: string; order: PaymentOrder };

export function CheckoutReceipt() {
  const { cart, clearCart, loading } = useCommerce();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [message, setMessage] = useState("");
  const [checking, setChecking] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    async function checkPayment() {
      try {
        const quoteId = receiptQuoteId();
        if (!quoteId) {
          setMessage("رسید این سفارش در این مرورگر پیدا نشد.");
          return;
        }
        const result = await commerce<PaymentResult>(`${checkoutApi}/status`, { quote_id: quoteId });
        if (!active) return;
        if (result.order?.paid) setReceipt({ quoteId, order: result.order });
        else if (result.order || result.pending) setMessage("پرداخت این سفارش هنوز تأیید نشده است.");
        else setMessage("رسید این سفارش در این مرورگر پیدا نشد.");
      } catch (reason) {
        if (active) setMessage((reason as Error).message);
      } finally {
        if (active) setChecking(false);
      }
    }
    void Promise.resolve().then(() => {
      if (active) void checkPayment();
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (!receipt || loading) return;
    const saved = readPendingOrder();
    if (!saved || saved.quoteId !== receipt.quoteId) return;
    if (cart.length && saved.cart === cartSignature(cart)) clearCart();
    savePendingOrder(null);
  }, [cart, clearCart, loading, receipt]);

  const items = receipt?.order.items ?? [];
  return (
    <main className="commerce-page min-h-screen pb-20" dir="rtl">
      <HeaderBackdrop />
      <div className="site-container py-10 sm:py-14">
        <section className="commerce-panel mx-auto max-w-xl" aria-labelledby="receipt-title">
          {receipt && <CircleCheck className="mb-4 size-10 text-[#187044]" aria-hidden="true" />}
          <h1 id="receipt-title" className="text-3xl font-medium">
            {receipt ? "پرداخت موفقیت‌آمیز بود" : "نتیجهٔ پرداخت"}
          </h1>
          {checking && <p className="mt-4 text-sm" role="status">در حال بررسی پرداخت…</p>}
          {receipt && (
            <>
              <p className="mt-4 text-sm text-[#725c65]">
                شمارهٔ سفارش <bdi className="font-semibold text-[#49313e]">{receipt.order.number}</bdi>
              </p>
              {items.length > 0 && (
                <div className="mt-6 rounded-xl bg-[#faf5f3] p-4">
                  <h2 className="mb-2 font-semibold">محصولات سفارش</h2>
                  <ul className="divide-y divide-[#eee3e5]" role="list">
                    {items.map((item) => (
                      <li key={item.id} className="flex items-baseline justify-between gap-3 py-3 text-sm">
                        <span className="min-w-0 wrap-break-word">{item.name}</span>
                        <span className="shrink-0 text-[#725c65]">تعداد {item.quantity.toLocaleString("fa-IR")}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
          {!checking && !receipt && <p className="commerce-error mt-4" role="status">{message}</p>}
          {!checking && (
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/track-order" className="commerce-button">پیگیری سفارش</Link>
              {receipt ? (
                <Link href="/shop" className="commerce-secondary">ادامهٔ خرید</Link>
              ) : (
                <button type="button" className="commerce-secondary" onClick={() => {
                  setChecking(true);
                  setAttempt((value) => value + 1);
                }}>
                  بررسی دوباره
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
