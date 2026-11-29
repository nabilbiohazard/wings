"use client";

import { useState, type FormEvent } from "react";
import { commerce } from "@/lib/commerce-client";
import { normalizePhone, type Customer } from "@/lib/commerce-types";
import { useCommerce } from "./provider";

type Screen = "login" | "register" | "recover";

export function PasswordAuthForm({ onSuccess }: { onSuccess?: () => void }) {
  const { loggedIn } = useCommerce();
  const [screen, setScreen] = useState<Screen>("login");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const registering = screen === "register";
  const recovering = screen === "recover";

  function switchTo(next: Screen) {
    setScreen(next);
    setError("");
    setSent(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (registering) {
      const phone = normalizePhone(String(fields.phone ?? ""));
      if (!phone) {
        setError("شماره موبایل معتبر وارد کنید.");
        return;
      }
      fields.phone = phone;
    }
    setError("");
    setSent(false);
    setBusy(true);
    try {
      if (recovering) {
        await commerce("auth/forgot-password", { email });
        setSent(true);
      } else {
        const { customer } = await commerce<{ customer: Customer }>(
          registering ? "auth/register" : "auth/login",
          fields,
        );
        await loggedIn(customer);
        onSuccess?.();
      }
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-medium">
        {registering
          ? "ساخت حساب"
          : recovering
            ? "بازیابی رمز عبور"
            : "ورود به حساب"}
      </h2>
      <form key={screen} method="post" onSubmit={submit} className="space-y-4">
        {registering && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="commerce-label">
                نام
                <input
                  className="commerce-input"
                  name="first_name"
                  autoComplete="given-name"
                  maxLength={80}
                  required
                />
              </label>
              <label className="commerce-label">
                نام خانوادگی
                <input
                  className="commerce-input"
                  name="last_name"
                  autoComplete="family-name"
                  maxLength={80}
                  required
                />
              </label>
            </div>
            <label className="commerce-label">
              شماره موبایل
              <input
                className="commerce-input"
                name="phone"
                type="tel"
                dir="ltr"
                autoComplete="tel"
                maxLength={20}
                required
              />
            </label>
          </>
        )}
        <label className="commerce-label">
          ایمیل
          <input
            className="commerce-input"
            name="email"
            type="email"
            dir="ltr"
            autoComplete={registering || recovering ? "email" : "username"}
            maxLength={100}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        {!recovering && (
          <label className="commerce-label">
            رمز عبور
            <input
              className="commerce-input"
              name="password"
              type="password"
              dir="ltr"
              autoComplete={registering ? "new-password" : "current-password"}
              minLength={registering ? 12 : undefined}
              maxLength={registering ? 128 : 4096}
              required
            />
            {registering && <span className="text-xs">حداقل ۱۲ نویسه</span>}
          </label>
        )}
        <button className="commerce-button w-full" disabled={busy}>
          {busy
            ? "در حال انجام…"
            : registering
              ? "ساخت حساب"
              : recovering
                ? "ارسال پیوند بازیابی"
                : "ورود"}
        </button>
      </form>
      {error && (
        <p className="commerce-error" role="alert">
          {error}
        </p>
      )}
      {sent && (
        <p role="status" className="text-sm leading-7">
          اگر حسابی با این ایمیل وجود داشته باشد، پیوند بازیابی برایت ارسال
          می‌شود.
        </p>
      )}
      <div className="flex flex-wrap gap-5 text-sm text-[#79465a]">
        {screen === "login" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => switchTo("register")}
            >
              ساخت حساب
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => switchTo("recover")}
            >
              رمز عبور را فراموش کردم
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => switchTo("login")}
          >
            بازگشت به ورود
          </button>
        )}
      </div>
    </div>
  );
}
