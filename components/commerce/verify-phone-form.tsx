"use client";

import { useState, type FormEvent } from "react";
import { commerce } from "@/lib/commerce-client";
import { digits, normalizePhone, type Customer } from "@/lib/commerce-types";
import { useCommerce } from "./provider";

export function VerifyPhoneForm() {
  const { customer, updateCustomer } = useCommerce();
  const [target, setTarget] = useState<{
    phone: string;
    length: number | null;
  }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      if (target) {
        const result = await commerce<{ customer: Customer }>(
          "auth/phone/verify",
          {
            code: digits(String(fields.get("code") ?? "").trim()),
            current_password: fields.get("current_password"),
          },
        );
        updateCustomer(result.customer);
      } else {
        const phone = normalizePhone(String(fields.get("phone") ?? ""));
        if (!phone) throw new Error("شماره موبایل معتبر وارد کنید.");
        const result = await commerce<{ code_length: number | null }>(
          "auth/phone/request",
          { phone },
        );
        setTarget({ phone, length: result.code_length });
      }
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-medium">فعال‌سازی ورود پیامکی</h2>
      <form
        key={target?.phone ?? "phone"}
        method="post"
        className="space-y-4"
        onSubmit={submit}
      >
        {target ? (
          <>
            <p className="text-sm">
              کد پیامک‌شده به <bdi>{target.phone}</bdi> را وارد کن.
            </p>
            <label className="commerce-label">
              کد پیامک
              <input
                className="commerce-input"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                minLength={target.length ?? 4}
                maxLength={target.length ?? 10}
                required
              />
            </label>
            <label className="commerce-label">
              رمز عبور فعلی
              <input
                className="commerce-input"
                name="current_password"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                maxLength={4096}
                required
              />
            </label>
          </>
        ) : (
          <label className="commerce-label">
            شماره ورود پیامکی
            <input
              className="commerce-input"
              name="phone"
              type="tel"
              dir="ltr"
              autoComplete="tel"
              maxLength={20}
              defaultValue={customer?.phone}
              required
            />
          </label>
        )}
        <button className="commerce-button w-full" disabled={busy}>
          {busy ? "در حال انجام…" : target ? "تأیید شماره" : "ارسال کد"}
        </button>
        {target && (
          <button
            type="button"
            className="text-sm text-[#79465a]"
            disabled={busy}
            onClick={() => {
              setTarget(undefined);
              setError("");
            }}
          >
            تغییر شماره یا دریافت کد جدید
          </button>
        )}
        {error && (
          <p className="commerce-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
