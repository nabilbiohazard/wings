"use client";

import { useState, type FormEvent } from "react";
import { commerce } from "@/lib/commerce-client";
import { digits } from "@/lib/commerce-types";

type TrackedOrder = { number: string; status_label: string };

export function OrderTrackingForm() {
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function track(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = new FormData(event.currentTarget);
    setOrder(null);
    setError("");
    setBusy(true);
    try {
      const result = await commerce<TrackedOrder>("orders/track", {
        number: digits(String(form.get("number") ?? "").trim()),
        contact: String(form.get("contact") ?? "").trim(),
      });
      setOrder(result);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={track}>
      <fieldset
        className="space-y-4"
        disabled={busy}
        onChange={() => {
          setOrder(null);
          setError("");
        }}
      >
        <label className="commerce-label">
          شمارهٔ سفارش
          <input className="commerce-input" name="number" dir="ltr" maxLength={100} required />
        </label>
        <label className="commerce-label">
          ایمیل یا شمارهٔ موبایل ثبت سفارش
          <input
            className="commerce-input"
            name="contact"
            dir="ltr"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={100}
            required
          />
        </label>
        <button className="commerce-button w-full" type="submit">
          {busy ? "در حال بررسی…" : "مشاهدهٔ وضعیت سفارش"}
        </button>
      </fieldset>
      {error && <p className="commerce-error" role="alert">{error}</p>}
      {order && (
        <div className="space-y-2 rounded-xl bg-[#faf5f3] p-4" role="status">
          <p className="text-sm text-[#725c65]">سفارش شمارهٔ <bdi>{order.number}</bdi></p>
          <p className="font-semibold">{order.status_label}</p>
        </div>
      )}
    </form>
  );
}
