"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { HeaderBackdrop } from "@/components/header-backdrop";
import { commerce } from "@/lib/commerce-client";
import {
  cartKey,
  cartPayload,
  digits,
  money,
  normalizePhone,
  type CartItem,
  type Customer,
  type Quote,
} from "@/lib/commerce-types";
import { SavedDesignPreview } from "../custom-design/SavedDesignPreview";
import { useCommerce } from "./provider";

const checkoutApi = "checkout/online";
const pendingKey = "wings-online-checkout";
const supportUrl = "https://wa.me/989376080574";

type PaymentOrder = {
  number: string;
  status_label: string;
  paid: boolean;
  payment_url: string | null;
  payment_form?: SepPaymentForm | null;
  payment_retry?: boolean;
};

type SepPaymentForm = { action: string; token: string };
type PaymentResult = { order: PaymentOrder | null; pending: boolean };
type PendingOrder = { quoteId: string; cart: string };
type QuoteRequest = {
  items: ReturnType<typeof cartPayload>[];
  address: Record<string, string>;
  email: string;
  coupon: string;
  note: string;
  terms: boolean;
  shipping_methods: string[];
};

function cartSignature(cart: CartItem[]) {
  return JSON.stringify(
    cart.map((item) => [cartKey(item), item.quantity]).sort(),
  );
}

function savePending(pending: PendingOrder | null) {
  try {
    if (pending) sessionStorage.setItem(pendingKey, JSON.stringify(pending));
    else sessionStorage.removeItem(pendingKey);
  } catch {
    // Checkout can still be retried in the current page when browser storage is disabled.
  }
}

function paymentUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol === "https:" ||
      (process.env.NODE_ENV === "development" &&
        url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname))
    )
      return url.href;
  } catch {
    return null;
  }
  return null;
}

function sepPaymentForm(value: PaymentOrder["payment_form"]) {
  if (
    !value ||
    typeof value.action !== "string" ||
    typeof value.token !== "string" ||
    !value.token
  ) return null;
  const action = paymentUrl(value.action);
  if (!action) return null;

  const url = new URL(action);
  if (url.username || url.password || url.hash) return null;
  if (
    url.origin !== "https://neo-pg.sep.ir" &&
    (url.origin !== "https://sep.shaparak.ir" || url.pathname !== "/OnlinePG/OnlinePG")
  ) return null;
  return { action, token: value.token };
}

function submitSepPayment(payment: SepPaymentForm) {
  const form = document.createElement("form");
  form.hidden = true;
  form.method = "POST";
  form.action = payment.action;
  const token = document.createElement("input");
  token.type = "hidden";
  token.name = "Token";
  token.value = payment.token;
  form.append(token);
  document.body.append(form);
  form.submit();
}

function OrderItem({ item }: { item: CartItem }) {
  const design = item.design;
  const charms = new Map<string, { name: string; quantity: number }>();
  for (const { charm } of design?.charms ?? []) {
    const existing = charms.get(charm.id);
    if (existing) existing.quantity += 1;
    else charms.set(charm.id, { name: charm.name, quantity: 1 });
  }

  return (
    <li
      className={`gap-4 rounded-2xl border border-[#eee3e5] bg-white p-3 sm:p-4 ${
        design
          ? "grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
          : "flex items-start"
      }`}
    >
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
      ) : (
        item.image && (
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
        )
      )}
      <div className="flex min-w-0 flex-1 flex-col px-1 py-1">
        <h3 className="wrap-break-word text-base leading-7 font-semibold text-[#38292e]">
          {design && (
            <span className="me-1 text-sm font-medium text-[#79465a]">بیس</span>
          )}{" "}
          {design?.product.name || item.name}
        </h3>
        {item.variation_label && (
          <p className="mt-1 wrap-break-word text-xs text-[#725c65]">
            {item.variation_label}
          </p>
        )}
        {charms.size > 0 && (
          <div className="mt-3 mb-4">
            <h4 className="mb-2 text-xs font-medium text-[#725c65]">
              چارم‌های انتخاب‌شده
            </h4>
            <ul className="flex flex-wrap gap-2" role="list">
              {Array.from(charms, ([id, { name, quantity }]) => (
                <li
                  key={id}
                  className="inline-flex max-w-full items-center gap-2 rounded-lg border border-[#eee3e5] bg-[#faf5f7] px-2.5 py-1.5 text-xs leading-5 text-[#49313e]"
                >
                  <span className="min-w-0 wrap-break-word">{name}</span>
                  {quantity > 1 && (
                    <bdi
                      dir="ltr"
                      className="shrink-0 rounded-md bg-[#efdee6] px-1.5 font-semibold"
                    >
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

function CheckoutForm({
  customer,
  cart,
  onPay,
}: {
  customer: Customer | null;
  cart: CartItem[];
  onPay: (quote: Quote) => void;
}) {
  const [states, setStates] = useState<Record<string, string> | null>(null);
  const [locationError, setLocationError] = useState("");
  const [locationAttempt, setLocationAttempt] = useState(0);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [request, setRequest] = useState<QuoteRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shippingChoices, setShippingChoices] = useState<string[]>([]);
  const lock = useRef(false);
  const subtotal = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  const hasPendingPrice = cart.some((item) => item.design_pending);
  const requiresPayment = quote !== null && Number(quote.total) > 0;
  const isCourierDelivery = quote?.shipping.some(
    (delivery) => delivery.selected === "wings_courier",
  );
  const isPostalDelivery = quote?.shipping.some(
    (delivery) => delivery.selected === "wings_post",
  );

  useEffect(() => {
    let active = true;
    commerce<{ states: Record<string, string> }>("locations")
      .then(({ states }) => {
        if (active) setStates(states);
      })
      .catch((reason) => {
        if (active) setLocationError(reason.message);
      });
    return () => {
      active = false;
    };
  }, [locationAttempt]);

  async function calculate(input: QuoteRequest) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setQuote(null);
    try {
      const result = await commerce<Quote>(`${checkoutApi}/quote`, input);
      const selected: string[] = [];
      for (const delivery of result.shipping)
        selected[delivery.package] = delivery.selected;
      setShippingChoices(selected);
      setQuote(result);
      setRequest(input);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (quote) {
      onPay(quote);
      setQuote(null);
      return;
    }
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const phone = normalizePhone(value("phone"));
    if (!phone) {
      setError("شماره موبایل معتبر وارد کنید.");
      return;
    }
    void calculate({
      items: cart.map(cartPayload),
      address: {
        first_name: value("first_name"),
        last_name: value("last_name"),
        phone,
        state: value("state"),
        city: value("city"),
        address_1: value("address_1"),
        address_2: value("address_2"),
        postcode: digits(value("postcode")),
      },
      email: value("email"),
      coupon: value("coupon"),
      note: value("note"),
      terms: form.get("terms") === "on",
      shipping_methods: [],
    });
  }

  function changeShipping(packageIndex: number, rateId: string) {
    if (!request) return;
    const methods = shippingChoices.slice();
    methods[packageIndex] = rateId;
    void calculate({ ...request, shipping_methods: methods });
  }

  return (
    <form
      onSubmit={submit}
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]"
    >
      <section
        className="commerce-panel min-w-0"
        aria-labelledby="checkout-recipient"
      >
        <h2 id="checkout-recipient" className="mb-5 text-xl font-semibold">
          اطلاعات گیرنده و ارسال
        </h2>
        <fieldset
          disabled={busy}
          className="grid min-w-0 gap-4 sm:grid-cols-2"
          onChange={() => {
            setQuote(null);
            setRequest(null);
            setError("");
          }}
        >
          <label className="commerce-label">
            نام
            <input
              className="commerce-input"
              name="first_name"
              autoComplete="given-name"
              defaultValue={customer?.first_name}
              required
              maxLength={100}
            />
          </label>
          <label className="commerce-label">
            نام خانوادگی
            <input
              className="commerce-input"
              name="last_name"
              autoComplete="family-name"
              defaultValue={customer?.last_name}
              required
              maxLength={100}
            />
          </label>
          <label className="commerce-label">
            شماره موبایل
            <input
              className="commerce-input"
              name="phone"
              type="tel"
              dir="ltr"
              autoComplete="tel"
              defaultValue={customer?.phone}
              required
              maxLength={24}
            />
          </label>
          <label className="commerce-label">
            ایمیل دریافت رسید
            <input
              className="commerce-input"
              name="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              defaultValue={customer?.email}
              required
              maxLength={100}
            />
          </label>
          <div className="commerce-label">
            <label htmlFor="checkout-state">استان</label>
            <select
              id="checkout-state"
              className="commerce-input"
              name="state"
              autoComplete="address-level1"
              required
              disabled={!states}
              defaultValue=""
            >
              <option value="">
                {states ? "استان را انتخاب کنید" : "دریافت فهرست استان‌ها"}
              </option>
              {Object.entries(states ?? {}).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <label className="commerce-label">
            شهر
            <input
              className="commerce-input"
              name="city"
              autoComplete="address-level2"
              required
              maxLength={100}
            />
          </label>
          {locationError && (
            <div className="commerce-error sm:col-span-2" role="alert">
              <p>{locationError}</p>
              <button
                type="button"
                className="underline"
                onClick={() => {
                  setLocationError("");
                  setLocationAttempt((attempt) => attempt + 1);
                }}
              >
                دریافت دوبارهٔ استان‌ها
              </button>
            </div>
          )}
          <label className="commerce-label sm:col-span-2">
            آدرس پستی، خیابان و پلاک
            <input
              className="commerce-input"
              name="address_1"
              autoComplete="address-line1"
              required
              maxLength={400}
            />
          </label>
          <label className="commerce-label">
            طبقه و واحد (اختیاری)
            <input
              className="commerce-input"
              name="address_2"
              autoComplete="address-line2"
              maxLength={100}
            />
          </label>
          <label className="commerce-label">
            کد پستی ده‌رقمی
            <input
              className="commerce-input"
              name="postcode"
              dir="ltr"
              autoComplete="postal-code"
              inputMode="numeric"
              pattern="[0-9۰-۹٠-٩]{10}"
              required
              maxLength={10}
            />
          </label>
          <label className="commerce-label sm:col-span-2">
            توضیح سفارش (اختیاری)
            <textarea
              className="commerce-input resize-y"
              name="note"
              rows={2}
              maxLength={1000}
            />
          </label>
          <label className="commerce-label sm:col-span-2">
            کد تخفیف (اختیاری)
            <input
              className="commerce-input"
              name="coupon"
              autoComplete="off"
              maxLength={100}
            />
          </label>
          <label className="flex items-start gap-2 text-sm leading-6 sm:col-span-2">
            <input
              className="mt-1 shrink-0 accent-[#9b5870]"
              type="checkbox"
              name="terms"
              required
            />
            <span>
              <Link
                href="/terms"
                target="_blank"
                rel="noopener"
                className="text-[#79465a] underline underline-offset-4"
              >
                قوانین و مقررات خرید
              </Link>{" "}
              را خوانده‌ام و می‌پذیرم.
            </span>
          </label>
        </fieldset>
      </section>
      <section
        className="commerce-panel min-w-0 space-y-4"
        aria-labelledby="checkout-summary"
      >
        <h2 id="checkout-summary" className="text-xl font-semibold">
          خلاصه سفارش
        </h2>
        <ul className="space-y-3" role="list">
          {cart.map((item) => (
            <OrderItem key={cartKey(item)} item={item} />
          ))}
        </ul>
        {!isCourierDelivery && !isPostalDelivery && quote?.shipping.map((delivery) => (
          <fieldset
            key={delivery.package}
            disabled={busy}
            className="min-w-0 space-y-2"
          >
            <legend className="mb-2 text-sm font-medium">
              روش ارسال{quote.shipping.length > 1 ? ` · ${delivery.name}` : ""}
            </legend>
            {delivery.rates.map((rate) => (
              <label
                key={rate.id}
                className="flex cursor-pointer flex-wrap items-center gap-2 rounded-xl border border-[#eee3e5] p-3 text-sm has-checked:border-[#9b5870] has-checked:bg-[#faf5f3]"
              >
                <input
                  type="radio"
                  name={`shipping-${delivery.package}`}
                  checked={delivery.selected === rate.id}
                  onChange={() => changeShipping(delivery.package, rate.id)}
                  className="accent-[#9b5870]"
                />
                <span className="flex-1">{rate.label}</span>
                <span>{money(rate.cost, quote.currency)}</span>
              </label>
            ))}
          </fieldset>
        ))}
        <dl
          className="space-y-2 rounded-xl bg-[#faf5f3] p-4 text-sm"
          aria-live="polite"
        >
          <div className="flex flex-wrap justify-between gap-2">
            <dt>{quote ? "جمع کالاها" : "جمع تقریبی کالاها"}</dt>
            <dd>
              {quote
                ? money(quote.subtotal, quote.currency)
                : hasPendingPrice
                  ? "در انتظار تأیید قیمت طرح"
                  : money(subtotal, "IRT")}
            </dd>
          </div>
          {quote && Number(quote.discount) > 0 && (
            <div className="flex flex-wrap justify-between gap-2">
              <dt>تخفیف</dt>
              <dd>{money(quote.discount, quote.currency)}</dd>
            </div>
          )}
          {quote && Number(quote.tax) > 0 && (
            <div className="flex flex-wrap justify-between gap-2">
              <dt>مالیات</dt>
              <dd>{money(quote.tax, quote.currency)}</dd>
            </div>
          )}
          {quote && (
            <div className="flex flex-wrap justify-between gap-2">
              <dt>
                {isCourierDelivery
                  ? "ارسال با اسنپ باکس"
                  : isPostalDelivery
                    ? "هزینهٔ پست"
                    : "هزینهٔ ارسال"}
              </dt>
              <dd>
                {isCourierDelivery
                  ? "هزینهٔ ارسال طبق نرخ اسنپ باکس به عهدهٔ شماست."
                  : money(quote.shipping_total, quote.currency)}
              </dd>
            </div>
          )}
          <div className="flex flex-wrap justify-between gap-2 border-t border-[#eee3e5] pt-2 font-semibold">
            <dt>مبلغ نهایی</dt>
            <dd>
              {quote
                ? money(quote.total, quote.currency)
                : "پس از محاسبه سفارش"}
            </dd>
          </div>
        </dl>
        {error && (
          <p role="alert" className="commerce-error">
            {error}
          </p>
        )}
        <button
          className={`commerce-button w-full${requiresPayment ? " commerce-button--payment" : ""}`}
          disabled={busy || !states}
        >
          {busy
            ? "در حال محاسبه…"
            : !quote
              ? "محاسبه هزینه ارسال و جمع سفارش"
              : requiresPayment
                ? "رفتن به درگاه"
                : "ثبت نهایی سفارش"}
        </button>
        {hasPendingPrice && (
          <p className="text-sm leading-7">
            اگر قیمت طرح تأیید نشد، از طریق{" "}
            <a
              href={supportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#79465a] underline"
            >
              پشتیبانی واتس‌اپ
            </a>{" "}
            پیگیری کنید.
          </p>
        )}
      </section>
    </form>
  );
}

export function Checkout() {
  const { cart, customer, loading, clearCart } = useCommerce();
  const [pending, setPending] = useState<PendingOrder | null>(null);
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [error, setError] = useState("");
  const [canEdit, setCanEdit] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    if (loading) return;
    let active = true;
    async function restore() {
      try {
        const saved = JSON.parse(
          sessionStorage.getItem(pendingKey) ?? "null",
        ) as PendingOrder | null;
        if (!saved || !/^[a-f0-9]{48}$/.test(saved.quoteId)) return;
        setPending(saved);
        const result = await commerce<PaymentResult>(`${checkoutApi}/status`, {
          quote_id: saved.quoteId,
        });
        if (!active) return;
        if (result.order) setOrder(result.order);
        else if (!result.pending) {
          setPending(null);
          savePending(null);
        }
      } catch (reason) {
        if (
          active &&
          reason instanceof Error &&
          !(reason instanceof SyntaxError)
        )
          setError(reason.message);
      } finally {
        if (active) setRestoring(false);
      }
    }
    void Promise.resolve().then(() => {
      if (active) return restore();
    });
    return () => {
      active = false;
    };
  }, [loading]);

  useEffect(() => {
    if (
      order?.paid &&
      pending &&
      cart.length &&
      pending.cart === cartSignature(cart)
    )
      clearCart();
  }, [cart, clearCart, order, pending]);

  async function place(request: PendingOrder) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setCanEdit(false);
    setPending(request);
    savePending(request);
    try {
      const result = await commerce<PaymentResult>(`${checkoutApi}/order`, {
        quote_id: request.quoteId,
      });
      if (!result.order)
        throw new Error(
          "درخواست سفارش دریافت شد. برای بررسی نتیجه دوباره تلاش کنید.",
        );
      setOrder(result.order);
      const form = sepPaymentForm(result.order.payment_form);
      const url = paymentUrl(result.order.payment_url);
      if (form) submitSepPayment(form);
      else if (url) window.location.assign(url);
      else if (result.order.payment_url || result.order.payment_form)
        setError("آدرس درگاه پرداخت معتبر نیست. با پشتیبانی تماس بگیرید.");
    } catch (reason) {
      setError((reason as Error).message);
      try {
        const status = await commerce<PaymentResult>(`${checkoutApi}/status`, {
          quote_id: request.quoteId,
        });
        if (status.order) setOrder(status.order);
        else setCanEdit(!status.pending);
      } catch {
        // Keep retrying this quote while the server cannot confirm whether it has an order.
      }
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  function reset() {
    setPending(null);
    setOrder(null);
    setError("");
    savePending(null);
  }

  const url = paymentUrl(order?.payment_url ?? null);
  const canRetry = Boolean(pending && (!order || order.payment_retry));
  return (
    <main className="commerce-page min-h-screen pb-20" dir="rtl">
      <HeaderBackdrop />
      <div className="site-container py-10">
        <h1 className="mb-6 text-3xl font-medium">ثبت سفارش</h1>
        {loading || restoring ? (
          <p role="status" className="commerce-panel">
            در حال دریافت سبد خرید…
          </p>
        ) : order || pending ? (
          <section className="commerce-panel max-w-xl space-y-4">
            <h2 className="text-xl font-semibold">
              {order ? `سفارش شمارهٔ ${order.number}` : "بررسی ثبت سفارش"}
            </h2>
            {order && (
              <p role="status">
                {order.paid ? "پرداخت سفارش تأیید شد." : order.status_label}
              </p>
            )}
            {error && (
              <p role="alert" className="commerce-error">
                {error}
              </p>
            )}
            {url && (
              <a className="commerce-button" href={url}>
                ادامهٔ پرداخت
              </a>
            )}
            {canRetry && pending && (
              <button
                className="commerce-button"
                disabled={busy}
                onClick={() => void place(pending)}
              >
                {busy
                  ? "در حال ثبت و انتقال…"
                  : order
                    ? "ادامهٔ پرداخت"
                    : "تلاش دوباره برای ثبت و پرداخت همین سفارش"}
              </button>
            )}
            {(canEdit || (order && !url && !canRetry)) && (
              <button
                type="button"
                className="commerce-secondary"
                disabled={busy}
                onClick={reset}
              >
                {order ? "بازگشت به خرید" : "بازگشت به اطلاعات سفارش"}
              </button>
            )}
          </section>
        ) : !cart.length ? (
          <section className="commerce-panel space-y-5 text-center">
            <p>سبد خرید شما خالی است.</p>
            <Link href="/shop" className="commerce-button">
              رفتن به فروشگاه
            </Link>
          </section>
        ) : null}
        {!loading && !restoring && cart.length > 0 && (
          <div hidden={Boolean(order || pending)}>
            <CheckoutForm
              key={cartSignature(cart)}
              customer={customer}
              cart={cart}
              onPay={(quote) =>
                void place({ quoteId: quote.id, cart: cartSignature(cart) })
              }
            />
          </div>
        )}
      </div>
    </main>
  );
}
