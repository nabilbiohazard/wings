import type { Metadata } from "next";
import { CheckoutReceipt } from "@/components/commerce/checkout-receipt";

export const metadata: Metadata = {
  title: "نتیجهٔ پرداخت | وینگز",
  robots: { index: false, follow: false },
};

export default function CheckoutSuccessPage() {
  return <CheckoutReceipt />;
}
