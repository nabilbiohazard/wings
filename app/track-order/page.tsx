import type { Metadata } from "next";
import { OrderTrackingForm } from "@/components/commerce/order-tracking-form";
import { HeaderBackdrop } from "@/components/header-backdrop";

export const metadata: Metadata = {
  title: "پیگیری سفارش | وینگز",
};

export default function TrackOrderPage() {
  return (
    <main className="commerce-page min-h-screen pb-20" dir="rtl">
      <HeaderBackdrop />
      <div className="site-container py-10 sm:py-14">
        <section className="commerce-panel mx-auto max-w-lg" aria-labelledby="tracking-title">
          <h1 id="tracking-title" className="text-3xl font-medium">پیگیری سفارش</h1>
          <p className="mt-3 mb-6 text-sm leading-7 text-[#725c65]">
            شمارهٔ سفارش را همراه با ایمیل یا شمارهٔ موبایلی که موقع خرید وارد کردی بنویس.
          </p>
          <OrderTrackingForm />
        </section>
      </div>
    </main>
  );
}
