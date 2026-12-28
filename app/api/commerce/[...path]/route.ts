import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import {
  bridge,
  challengeCookie,
  checkoutCookie,
  CommerceError,
  cookieOptions,
  failure,
  previewCookie,
  previewLoginEnabled,
  readBody,
  requireSameOrigin,
  sessionAge,
  sessionCookie,
} from "@/lib/commerce-server";
import { digits, normalizePhone } from "@/lib/commerce-types";
import type { Customer } from "@/lib/commerce-types";

export const runtime = "nodejs";
type Context = { params: Promise<{ path: string[] }> };
const challengeLengthCookie = "wings_otp_length";
const linkChallengeCookie = "wings_otp_link";
const linkLengthCookie = "wings_otp_link_length";
const allowed: Record<string, string[]> = {
  me: ["GET", "PATCH"],
  addresses: ["GET", "POST"],
  orders: ["GET"],
  "orders/track": ["POST"],
  "checkout/quote": ["POST"],
  "checkout/order": ["POST"],
  "checkout/online/quote": ["POST"],
  "checkout/online/order": ["POST"],
  "checkout/online/status": ["POST"],
  locations: ["GET"],
  cart: ["GET", "PUT"],
  "designs/prepare": ["POST"],
  "designs/catalogue": ["GET"],
};

async function handle(request: Request, context: Context) {
  try {
    const path = (await context.params).path.join("/");
    const method = request.method;
    if (method !== "GET") requireSameOrigin(request);
    const jar = await cookies();
    function clearChallenges() {
      jar.delete(challengeCookie);
      jar.delete(challengeLengthCookie);
      jar.delete(linkChallengeCookie);
      jar.delete(linkLengthCookie);
    }
    async function openSession(result: { token: string; customer: Customer }) {
      if (jar.has(sessionCookie))
        await bridge("auth/logout", request, "POST", {}).catch(() => undefined);
      jar.set(sessionCookie, result.token, { ...cookieOptions, maxAge: sessionAge });
      clearChallenges();
      return Response.json(
        { customer: result.customer },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const previewLogin = previewLoginEnabled();
    const onlineCheckout = /^checkout\/online\/(quote|order|status)$/.test(path);
    const authenticated =
      !path.startsWith("products/") &&
      !path.startsWith("designs/") &&
      path !== "orders/track" &&
      path !== "locations";

    if (previewLogin && authenticated) {
      const headers = { "Cache-Control": "no-store" };
      if (path === "auth/preview" && method === "POST") {
        const body = await readBody(request);
        const phone =
          typeof body.phone === "string" ? normalizePhone(body.phone) : null;
        if (!phone)
          throw new CommerceError("شماره موبایل معتبر وارد کنید.", 400);
        // This cookie only identifies the local preview and is never sent to WordPress.
        jar.set(previewCookie, phone, { ...cookieOptions, maxAge: sessionAge });
        return Response.json({ customer: previewCustomer(phone) }, { headers });
      }
      if (path === "auth/logout" && method === "POST") {
        jar.delete(previewCookie);
        return Response.json({ success: true }, { headers });
      }
      const phone = normalizePhone(jar.get(previewCookie)?.value ?? "");
      if (path === "me" && method === "GET") {
        if (!phone) throw new CommerceError("ابتدا وارد حساب شوید.", 401);
        return Response.json({ customer: previewCustomer(phone) }, { headers });
      }
      if (path === "orders" && method === "GET" && phone) {
        return Response.json({ orders: [], total: 0, pages: 1 }, { headers });
      }
      throw new CommerceError("این بخش به اتصال حساب فروشگاه نیاز دارد.", 503);
    }

    if (path === "auth/options" && method === "GET") {
      const options = !process.env.WINGS_BRIDGE_URL
        ? { password: true, sms: false }
        : await bridge<{ password: boolean; sms: boolean }>(
            path, request, "GET", undefined, false,
          ).catch((error) => {
            if (error instanceof CommerceError && error.status === 404)
              return { password: false, sms: true };
            throw error;
          });
      return Response.json(options, { headers: { "Cache-Control": "no-store" } });
    }
    if (
      method === "POST" &&
      ["auth/login", "auth/register", "auth/change-password"].includes(path)
    ) {
      const result = await bridge<{ token: string; customer: Customer }>(
        path, request, method, await readBody(request), path === "auth/change-password",
      );
      return await openSession(result);
    }
    if (
      method === "POST" &&
      (path === "auth/forgot-password" || path === "auth/reset-password")
    ) {
      await bridge(path, request, method, await readBody(request), false);
      return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
    }
    const linkingPhone = path.startsWith("auth/phone/");
    const otpCookie = linkingPhone ? linkChallengeCookie : challengeCookie;
    const lengthCookie = linkingPhone ? linkLengthCookie : challengeLengthCookie;
    if (method === "POST" && (path === "auth/request" || path === "auth/phone/request")) {
      const body = await readBody(request);
      const phone =
        typeof body.phone === "string" ? normalizePhone(body.phone) : null;
      if (!phone) throw new CommerceError("شماره موبایل معتبر وارد کنید.", 400);
      const result = await bridge<{
        challenge: string;
        retry_after: number;
        code_length?: number;
      }>(path, request, "POST", { phone }, linkingPhone);
      jar.set(otpCookie, result.challenge, {
        ...cookieOptions,
        maxAge: 300,
      });
      const length =
        Number.isInteger(result.code_length) &&
        result.code_length! >= 4 &&
        result.code_length! <= 10
          ? result.code_length!
          : null;
      if (length)
        jar.set(lengthCookie, String(length), {
          ...cookieOptions,
          maxAge: 300,
        });
      else jar.delete(lengthCookie);
      return Response.json(
        { retry_after: result.retry_after, code_length: length },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (method === "POST" && (path === "auth/verify" || path === "auth/phone/verify")) {
      const body = await readBody(request);
      const code =
        typeof body.code === "string" ? digits(body.code.trim()) : "";
      const challenge = jar.get(otpCookie)?.value;
      const expectedLength = Number(jar.get(lengthCookie)?.value || 0);
      if (
        !challenge ||
        !/^\d{4,10}$/.test(code) ||
        (expectedLength >= 4 &&
          expectedLength <= 10 &&
          code.length !== expectedLength)
      )
        throw new CommerceError(
          "کد پیامک‌شده را کامل وارد کنید یا دوباره کد بگیرید.",
          400,
        );
      if (linkingPhone) {
        const { customer } = await bridge<{ customer: Customer }>(
          path, request, "POST", { code, challenge, current_password: body.current_password },
        );
        jar.delete(otpCookie);
        jar.delete(lengthCookie);
        return Response.json({ customer }, { headers: { "Cache-Control": "no-store" } });
      }
      const result = await bridge<{ token: string; customer: Customer }>(
        "auth/verify",
        request,
        "POST",
        { code, challenge },
        false,
      );
      return await openSession(result);
    }
    if (path === "auth/logout" && method === "POST") {
      if (jar.has(sessionCookie)) {
        try {
          await bridge("auth/logout", request, "POST", {});
        } catch (error) {
          if (!(error instanceof CommerceError) || error.status !== 401)
            throw error;
        }
      }
      jar.delete(sessionCookie);
      clearChallenges();
      return Response.json(
        { success: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    let methods = allowed[path];
    if (/^addresses\/[a-f0-9-]{36}$/.test(path)) methods = ["PATCH", "DELETE"];
    if (/^orders\/[1-9]\d*$/.test(path)) methods = ["GET"];
    if (/^orders\/[1-9]\d*\/cancel$/.test(path)) methods = ["POST"];
    if (/^products\/[1-9]\d*\/variations$/.test(path)) methods = ["GET"];
    if (/^checkout\/requests\/[a-f0-9-]{36}$/.test(path)) methods = ["GET"];
    if (!methods?.includes(method))
      throw new CommerceError("مسیر درخواست پیدا نشد.", 404);
    const body =
      method === "GET" || method === "DELETE"
        ? undefined
        : await readBody(request, path === "orders/track" ? 2048 : 524288);
    if (onlineCheckout && !/^[a-f0-9]{64}$/.test(jar.get(checkoutCookie)?.value ?? ""))
      jar.set(checkoutCookie, randomBytes(32).toString("hex"), {
        ...cookieOptions,
        maxAge: sessionAge,
      });
    const query = new URL(request.url).searchParams;
    const hasStoreCharms = (value: unknown) => {
      const design = value as
        { charms?: { charm?: { id?: string } }[] } | undefined;
      return (
        Array.isArray(design?.charms) &&
        design.charms.some(
          (item) =>
            typeof item.charm?.id === "string" &&
            /^woo-\d+$/.test(item.charm.id),
        )
      );
    };
    const needsStoreCharms =
      hasStoreCharms(body?.design) ||
      (Array.isArray(body?.items) &&
        body.items.some((item) => hasStoreCharms(item?.design)));
    if (needsStoreCharms) {
      const capability = await bridge<{ source?: string }>(
        "designs/catalogue",
        request,
        "GET",
        undefined,
        false,
      ).catch((error) => {
        if (error instanceof CommerceError && error.status === 404)
          throw new CommerceError(
            "برای ثبت طرح با چارم‌های محصولات فروشگاه، افزونهٔ وینگز را به نسخهٔ ۱.۲.۱ به‌روزرسانی کنید. طرح شما در سبد محفوظ می‌ماند.",
            503,
          );
        throw error;
      });
      if (capability.source !== "woocommerce")
        throw new CommerceError(
          "برای ثبت طرح با چارم‌های محصولات فروشگاه، افزونهٔ وینگز را به نسخهٔ ۱.۲.۱ به‌روزرسانی کنید. طرح شما در سبد محفوظ می‌ماند.",
          503,
        );
    }
    if (
      !needsStoreCharms &&
      Array.isArray(body?.items) &&
      body.items.some(
        (item: unknown) => item && typeof item === "object" && "design" in item,
      )
    ) {
      // An old WordPress bridge may silently drop unknown fields and turn a design into a plain product.
      try {
        await bridge("designs/catalogue", request, "GET", undefined, false);
      } catch (error) {
        if (error instanceof CommerceError && error.status === 404)
          throw new CommerceError(
            "طرح در سبد شما محفوظ است. برای ثبت سفارش طرح، افزونهٔ وینگز روی وردپرس باید به نسخهٔ ۱.۱.۰ یا جدیدتر به‌روزرسانی شود.",
            503,
          );
        throw error;
      }
    }
    const suffix =
      path === "orders"
        ? `?page=${Math.max(1, Math.min(10000, Number(query.get("page")) || 1))}`
        : "";
    const result = await bridge(
      path + suffix,
      request,
      method,
      body,
      onlineCheckout ? "optional" : authenticated,
    ).catch((error) => {
      if (onlineCheckout && error instanceof CommerceError && error.status === 404)
        throw new CommerceError("برای فعال‌شدن پرداخت آنلاین، افزونهٔ وینگز در وردپرس باید به‌روزرسانی شود.", 503);
      throw error;
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error);
  }
}

function previewCustomer(phone: string): Customer {
  return { id: -Number(phone), phone, first_name: "", last_name: "", email: "" };
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;
