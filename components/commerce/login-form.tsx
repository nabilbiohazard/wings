"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { commerce } from "@/lib/commerce-client";
import { digits, normalizePhone } from "@/lib/commerce-types";
import type { Customer } from "@/lib/commerce-types";
import { useCommerce } from "./provider";
import { PasswordAuthForm } from "./password-auth-form";

export function LoginForm({ onSuccess }: { onSuccess?: () => void }) {
  const { customer, loading, loggedIn, previewLogin } = useCommerce();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeLength, setCodeLength] = useState<number | null>(4);
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [options, setOptions] = useState<{ password: boolean; sms: boolean }>();
  const [useSms, setUseSms] = useState(false);
  const phoneButton = previewLogin ? "ورود" : "دریافت کد ورود";
  const phoneBusy = previewLogin ? "در حال ورود…" : "در حال ارسال…";
  useEffect(() => {
    if (previewLogin || loading || customer) return;
    let active = true;
    void commerce<{ password: boolean; sms: boolean }>("auth/options")
      .then((result) => { if (active) setOptions(result); })
      .catch(() => { if (active) setOptions({ password: true, sms: false }); });
    return () => { active = false; };
  }, [previewLogin, loading, customer]);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(
      () => setSeconds((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [seconds]);
  async function send() {
    const normalized = normalizePhone(phone);
    if (!normalized) {
      setError("شماره موبایل معتبر وارد کنید؛ مانند ۰۹۱۲۱۲۳۴۵۶۷.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (previewLogin) {
        const { customer } = await commerce<{ customer: Customer }>(
          "auth/preview",
          { phone: normalized },
        );
        await loggedIn(customer);
        onSuccess?.();
        return;
      }
      const result = await commerce<{
        retry_after: number;
        code_length?: number | null;
      }>("auth/request", {
        phone: normalized,
      });
      setPhone(normalized);
      setStep("code");
      setCode("");
      setCodeLength(
        result.code_length &&
          result.code_length >= 4 &&
          result.code_length <= 10
          ? result.code_length
          : null,
      );
      setSeconds(result.retry_after);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await commerce<{ customer: Customer }>("auth/verify", {
        code: digits(code),
      });
      await loggedIn(result.customer);
      onSuccess?.();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (loading)
    return (
      <p className="py-8 text-center text-sm" role="status">
        در حال بررسی حساب…
      </p>
    );
  if (customer)
    return (
      <div className="space-y-5 py-6 text-center">
        <p>خوش آمدید، {customer.first_name || customer.phone}</p>
        <Link href="/account" onClick={onSuccess} className="commerce-button">
          ورود به داشبورد
        </Link>
      </div>
    );
  if (!previewLogin && !options)
    return <p className="py-8 text-center text-sm" role="status">در حال دریافت روش‌های ورود…</p>;
  if (!previewLogin && options?.password && !useSms)
    return (
      <div className="mx-auto max-w-md space-y-5 py-4">
        <PasswordAuthForm onSuccess={onSuccess} />
        {options.sms && (
          <button className="commerce-secondary w-full" type="button" onClick={() => setUseSms(true)}>
            ورود با پیامک
          </button>
        )}
      </div>
    );
  return (
    <div className="mx-auto max-w-md space-y-5 py-4">
      <div>
        <h2 className="text-xl font-medium">
          {previewLogin ? "ورود آزمایشی" : "ورود / ساخت حساب"}
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#8b777d]">
          {previewLogin
            ? "برای ورود به حساب آزمایشی، شماره موبایل را وارد کنید."
            : options?.password
              ? "برای ورود پیامکی به حساب ساخته‌شده با ایمیل، ابتدا در اطلاعات حساب شماره را تأیید کنید."
              : "با شماره موبایل وارد شوید. اگر حساب ندارید، حساب شما پس از تأیید شماره ساخته می‌شود."}
        </p>
      </div>
      {previewLogin || step === "phone" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
          className="space-y-4"
        >
          <label className="commerce-label">
            شماره موبایل
            <input
              className="commerce-input"
              type="tel"
              dir="ltr"
              autoComplete="tel"
              inputMode="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="09121234567"
              required
              maxLength={20}
            />
          </label>
          <button className="commerce-button w-full" disabled={busy}>
            {busy ? phoneBusy : phoneButton}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <p className="text-sm">
            کد پیامک‌شده به <b dir="ltr">{phone}</b> را وارد کنید.
          </p>
          <label className="commerce-label">
            کد ورود
            <input
              autoFocus
              className="commerce-input text-center tracking-[0.5em]"
              dir="ltr"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={codeLength || 10}
              value={code}
              onChange={(event) =>
                setCode(digits(event.target.value).replace(/\D/g, ""))
              }
              required
              pattern={codeLength ? `[0-9]{${codeLength}}` : "[0-9]{4,10}"}
            />
          </label>
          <button
            className="commerce-button w-full"
            disabled={
              busy ||
              (codeLength
                ? code.length !== codeLength
                : code.length < 4 || code.length > 10)
            }
          >
            {busy ? "در حال بررسی…" : "تأیید و ورود"}
          </button>
          <div className="flex justify-between gap-4 text-xs text-[#79465a]">
            <button
              type="button"
              disabled={busy || seconds > 0}
              onClick={() => void send()}
            >
              {seconds > 0
                ? `ارسال مجدد (${new Intl.NumberFormat("fa").format(seconds)} ثانیه)`
                : "ارسال مجدد کد"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setStep("phone");
                setCode("");
                setError("");
              }}
            >
              تغییر شماره
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="commerce-error" role="alert">
          {error}
        </p>
      )}
      {!previewLogin && options?.password && (
        <button className="commerce-secondary w-full" type="button" disabled={busy} onClick={() => {
          setUseSms(false);
          setStep("phone");
          setCode("");
          setError("");
        }}>
          ورود با ایمیل و رمز عبور
        </button>
      )}
    </div>
  );
}
