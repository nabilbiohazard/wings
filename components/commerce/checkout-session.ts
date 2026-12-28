import { cartKey, type CartItem } from "@/lib/commerce-types";

export const checkoutApi = "checkout/online";
const pendingKey = "wings-online-checkout";
const quoteIdPattern = /^[a-f0-9]{48}$/;

export type SepPaymentForm = { action: string; token: string };
export type PaymentOrder = {
  number: string;
  status_label: string;
  paid: boolean;
  payment_url: string | null;
  payment_form?: SepPaymentForm | null;
  payment_retry?: boolean;
  items?: { id: number; name: string; quantity: number }[];
};
export type PaymentResult = { order: PaymentOrder | null; pending: boolean };
export type PendingOrder = { quoteId: string; cart: string };

export function cartSignature(cart: CartItem[]) {
  return JSON.stringify(cart.map((item) => [cartKey(item), item.quantity]).sort());
}

export function readPendingOrder(): PendingOrder | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(pendingKey) ?? "null") as PendingOrder | null;
    if (typeof saved?.quoteId === "string" && quoteIdPattern.test(saved.quoteId) && typeof saved.cart === "string") return saved;
  } catch {
    return null;
  }
  return null;
}

export function savePendingOrder(pending: PendingOrder | null) {
  try {
    if (pending) sessionStorage.setItem(pendingKey, JSON.stringify(pending));
    else sessionStorage.removeItem(pendingKey);
  } catch {
    // Checkout can still be retried in the current page when browser storage is disabled.
  }
}

export function checkoutSuccessPath(quoteId: string) {
  return `/checkout/success#${quoteId}`;
}

export function receiptQuoteId() {
  const fragment = window.location.hash.slice(1);
  if (fragment) return quoteIdPattern.test(fragment) ? fragment : null;
  return readPendingOrder()?.quoteId ?? null;
}
