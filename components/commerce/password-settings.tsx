"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { commerce } from "@/lib/commerce-client";

export function PasswordSettings({ reset = false }: { reset?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setError("");
    setSaved(false);
    if (fields.password !== fields.confirm_password) {
      setError("رمز عبور جدید و تکرارش یکسان نیستند.");
      return;
    }
    setBusy(true);
    try {
      if (reset) {
        const link = new URLSearchParams(window.location.hash.slice(1));
        await commerce("auth/reset-password", {
          login: link.get("login"),
          key: link.get("key"),
          password: fields.password,
        });
        window.history.replaceState(null, "", window.location.pathname);
      } else {
        await commerce("auth/change-password", {
          current_password: fields.current_password,
          password: fields.password,
        });
      }
      form.reset();
      setSaved(true);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-medium">
        {reset ? "انتخاب رمز عبور جدید" : "تغییر رمز عبور"}
      </h2>
      {saved && reset ? (
        <div className="space-y-4">
          <p role="status">رمز عبور ذخیره شد.</p>
          <Link
            className="commerce-button"
            href="/account"
            onNavigate={(event) => {
              event.preventDefault();
              // Reload the provider so it rechecks the previous session after a reset.
              window.location.assign(
                new URL("/account", window.location.origin).href,
              );
            }}
          >
            بازگشت به ورود
          </Link>
        </div>
      ) : (
        <form method="post" className="space-y-4" onSubmit={submit}>
          {!reset && (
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
          )}
          <label className="commerce-label">
            رمز عبور جدید
            <input
              className="commerce-input"
              name="password"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
            <span className="text-xs">حداقل ۱۲ نویسه</span>
          </label>
          <label className="commerce-label">
            تکرار رمز عبور جدید
            <input
              className="commerce-input"
              name="confirm_password"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          <button className="commerce-button w-full" disabled={busy}>
            {busy ? "در حال ذخیره…" : "ذخیره رمز عبور"}
          </button>
          {error && (
            <p className="commerce-error" role="alert">
              {error}
            </p>
          )}
          {saved && <p role="status">رمز عبور تغییر کرد.</p>}
        </form>
      )}
    </section>
  );
}
