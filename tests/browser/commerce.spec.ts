import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

test("a guest opens order tracking from the navigation and uses either checkout contact", async ({ page, isMobile }) => {
  const phone = "۰۹۱۲۳۴۵۶۷۸۹";
  await page.route("**/api/commerce/orders/track", (route) => {
    expect(route.request().method()).toBe("POST");
    const body = route.request().postDataJSON();
    expect(body.number).toBe("1001");
    if (!["buyer@example.com", phone].includes(body.contact)) {
      return route.fulfill({ status: 404, json: { message: "سفارشی با این مشخصات پیدا نشد." } });
    }
    return route.fulfill({ json: { number: "1001", status_label: "در حال انجام" } });
  });

  await page.goto("/cart");
  if (isMobile) await page.getByRole("button", { name: "منو", exact: true }).click();
  await page.getByRole("navigation", { name: "منوی اصلی" }).getByRole("link", { name: "پیگیری سفارش" }).click();
  await expect(page).toHaveURL(/\/track-order$/);
  const tracking = page.getByRole("region", { name: "پیگیری سفارش" });
  await tracking.getByLabel("شمارهٔ سفارش").fill("۱۰۰۱");
  const contact = tracking.getByLabel("ایمیل یا شمارهٔ موبایل ثبت سفارش");
  await contact.fill("wrong@example.com");
  const submit = tracking.getByRole("button", { name: "مشاهدهٔ وضعیت سفارش" });
  await submit.click();
  await expect(tracking.getByRole("alert")).toHaveText("سفارشی با این مشخصات پیدا نشد.");

  await contact.fill("buyer@example.com");
  await submit.click();
  await expect(tracking.getByRole("status")).toContainText("در حال انجام");
  await expect(tracking.getByRole("status")).toContainText("1001");

  await contact.fill(phone);
  await expect(tracking.getByRole("status")).toHaveCount(0);
  await submit.click();
  await expect(tracking.getByRole("status")).toContainText("1001");
  await expect(page).toHaveURL(/\/track-order$/);
});

test("an empty guest checkout shows a link back to the shop", async ({
  page,
}) => {
  await mockStore(page, false);
  await page.goto("/checkout");
  await expect(page.getByText("سبد خرید شما خالی است.")).toBeVisible();
  await expect(page.getByRole("link", { name: "رفتن به فروشگاه" })).toHaveAttribute("href", "/shop");
  await expect(page.getByRole("heading", { name: "پرداخت کارت‌به‌کارت" })).toHaveCount(0);
});

test("a null stored cart opens checkout with an empty cart", async ({ page }) => {
  await mockStore(page, false);
  await page.addInitScript(() => localStorage.setItem("wings-cart-v1", "null"));

  await page.goto("/checkout");

  await expect(page.getByText("سبد خرید شما خالی است.")).toBeVisible();
  await expect(page.locator("html#__next_error__")).toHaveCount(0);
});

const customer = {
  id: 7,
  phone: "09121234567",
  first_name: "نیلوفر",
  last_name: "احمدی",
  email: "niloofar@example.com",
};
const address = {
  id: "c36b2367-7875-4446-a93a-c88f386fe2e5",
  label: "منزل",
  first_name: "نیلوفر",
  last_name: "احمدی",
  phone: customer.phone,
  country: "IR",
  state: "THR",
  city: "تهران",
  address_1: "خیابان بهار، پلاک ۱۰",
  address_2: "واحد ۲",
  postcode: "1234567890",
};
const product = {
  id: 10,
  slug: "necklace",
  name: "گردنبند پروانه",
  image: "",
  images: [],
  category: "necklaces",
  price: 25000,
  isInStock: true,
};
const order = {
  id: 1001,
  number: "1001",
  status: "on-hold",
  status_label: "در انتظار بررسی",
  created: "2026-10-14T12:00:00+03:30",
  currency: "IRR",
  total: "300000",
  subtotal: "250000",
  discount: "0",
  shipping_total: "50000",
  tax: "0",
  payment_title: "ثبت سفارش بدون پرداخت آنلاین",
  customer_note: "",
  shipping: address,
  items: [
    {
      id: 1,
      product_id: 10,
      variation_id: 0,
      name: product.name,
      quantity: 1,
      total: "250000",
      image: "",
      attributes: [],
    },
  ],
  notes: [
    {
      id: 1,
      note: "سفارش شما در حال آماده‌سازی است.",
      created: "2026-10-14T12:00:00+03:30",
    },
  ],
  can_cancel: true,
};

async function mockStore(page: Page, loggedIn = true) {
  let authenticated = loggedIn;
  let addresses = [address];
  await page.route("**/api/woo/products", (route) =>
    route.fulfill({ json: { success: true, products: [product] } }),
  );
  await page.route("**/api/commerce/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/commerce/", "");
    if (path === "auth/options")
      return route.fulfill({ json: { password: false, sms: true } });
    if (path === "auth/request")
      return route.fulfill({ json: { retry_after: 60 } });
    if (path === "auth/verify") {
      authenticated = true;
      return route.fulfill({ json: { customer } });
    }
    if (path === "auth/logout") {
      authenticated = false;
      return route.fulfill({ json: { success: true } });
    }
    if (path === "locations")
      return route.fulfill({
        json: { states: { THR: "تهران", ESF: "اصفهان" } },
      });
    if (!authenticated)
      return route.fulfill({
        status: 401,
        json: { message: "برای ادامه وارد شوید." },
      });
    if (path === "me") return route.fulfill({ json: { customer } });
    if (path === "cart")
      return route.fulfill({
        json: { items: loggedIn ? [{ ...product, quantity: 1 }] : [] },
      });
    if (path.startsWith("addresses")) {
      if (request.method() === "POST")
        addresses = [
          ...addresses,
          {
            ...request.postDataJSON(),
            id: "d36b2367-7875-4446-a93a-c88f386fe2e5",
          },
        ];
      if (request.method() === "DELETE")
        addresses = addresses.filter((item) => item.id !== path.split("/")[1]);
      return route.fulfill({ json: { addresses } });
    }
    if (path.startsWith("orders/")) return route.fulfill({ json: { order } });
    if (path === "orders")
      return route.fulfill({ json: { orders: [order], total: 1, pages: 1 } });
    return route.fulfill({ status: 404, json: { message: "یافت نشد" } });
  });
}

test("SMS login exposes real account navigation after verification", async ({
  page,
}) => {
  await mockStore(page, false);
  await page.goto("/account");
  await page
    .getByRole("textbox", { name: "شماره موبایل", exact: true })
    .fill("۰۹۱۲۱۲۳۴۵۶۷");
  await page.getByRole("button", { name: "دریافت کد ورود" }).click();
  await page
    .getByRole("textbox", { name: "کد ورود", exact: true })
    .fill("۱۲۳۴");
  await page.getByRole("button", { name: "تأیید و ورود" }).click();
  await expect(
    page.getByRole("navigation", { name: "حساب کاربری" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "آدرس‌های من", exact: true })).toBeVisible();
});

test("password registration opens the customer account without requesting SMS", async ({ page }) => {
  await mockStore(page, false);
  const profile = {
    ...customer,
    first_name: "آوا",
    last_name: "محمدی",
    email: "ava@example.test",
    login_email: "ava@example.test",
    phone_verified: false,
    password_enabled: true,
  };
  let registered = false;
  const smsRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/commerce/auth/request")) smsRequests.push(request.url());
  });
  await page.route("**/api/commerce/auth/options", (route) =>
    route.fulfill({ json: { password: true, sms: false } }),
  );
  await page.route("**/api/commerce/auth/register", (route) => {
    expect(route.request().postDataJSON()).toEqual({
      first_name: "آوا",
      last_name: "محمدی",
      phone: "09121234567",
      email: "ava@example.test",
      password: "an-example-password",
    });
    registered = true;
    return route.fulfill({ json: { customer: profile } });
  });
  await page.route("**/api/commerce/me", (route) =>
    registered ? route.fulfill({ json: { customer: profile } }) : route.fallback(),
  );
  await page.route("**/api/commerce/cart", (route) =>
    registered ? route.fulfill({ json: { items: [] } }) : route.fallback(),
  );
  await page.goto("/account");
  await page.getByRole("button", { name: "ساخت حساب", exact: true }).click();
  await page.getByLabel("نام", { exact: true }).fill("آوا");
  await page.getByLabel("نام خانوادگی", { exact: true }).fill("محمدی");
  await page.getByLabel("شماره موبایل", { exact: true }).fill("۰۹۱۲۱۲۳۴۵۶۷");
  await page.getByLabel("ایمیل", { exact: true }).fill("ava@example.test");
  await page.locator('input[name="password"]').fill("an-example-password");
  await page.getByRole("button", { name: "ساخت حساب", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "حساب کاربری" })).toBeVisible();
  await page.goto("/account/profile");
  await expect(page.getByRole("heading", { name: "تغییر رمز عبور" })).toBeVisible();
  await expect(page.getByLabel("شماره موبایل", { exact: true })).toBeEditable();
  expect(smsRequests).toEqual([]);
});

test("Console OTP accepts the complete provider code without truncating it", async ({
  page,
}) => {
  await mockStore(page, false);
  await page.route("**/api/commerce/auth/request", (route) =>
    route.fulfill({ json: { retry_after: 60, code_length: 10 } }),
  );
  const sent = page.waitForRequest((request) =>
    request.url().endsWith("/api/commerce/auth/verify"),
  );
  await page.goto("/account");
  await page
    .getByRole("textbox", { name: "شماره موبایل", exact: true })
    .fill("09121234567");
  await page
    .getByRole("button", { name: "دریافت کد ورود", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "کد ورود", exact: true })
    .fill("۱۲۳۴۵۶۷۸۹۰");
  await page.getByRole("button", { name: "تأیید و ورود", exact: true }).click();
  expect((await sent).postDataJSON().code).toBe("1234567890");
  await expect(
    page.getByRole("navigation", { name: "حساب کاربری" }),
  ).toBeVisible();
});

test("address book saves a WooCommerce province code and recipient details", async ({
  page,
}) => {
  await mockStore(page);
  await page.goto("/account/addresses");
  await page.getByRole("button", { name: "آدرس جدید", exact: true }).click();
  await page.getByRole("textbox", { name: "عنوان آدرس" }).fill("دفتر");
  await page
    .getByRole("combobox", { name: "استان", exact: true })
    .selectOption("ESF");
  await page.getByRole("textbox", { name: "شهر", exact: true }).fill("اصفهان");
  await page
    .getByRole("textbox", { name: "کد پستی ده‌رقمی" })
    .fill("1234567890");
  await page
    .getByRole("textbox", { name: "آدرس کامل" })
    .fill("خیابان نمونه، پلاک ۵");
  await page.getByRole("button", { name: "ذخیره آدرس", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "دفتر WINGS ADDRESS", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("اصفهان، اصفهان، خیابان نمونه، پلاک ۵"),
  ).toBeVisible();
});

test("existing orders remain visible from the account", async ({
  page,
}) => {
  await mockStore(page);
  await page.goto("/account/orders/1001");
  await expect(
    page.getByText("سفارش شما در حال آماده‌سازی است."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "لغو سفارش", exact: true }),
  ).toBeVisible();
});

test("foreign order errors are shown without displaying another customer's data", async ({
  page,
}) => {
  await mockStore(page);
  await page.route("**/api/commerce/orders/999", (route) =>
    route.fulfill({ status: 404, json: { message: "سفارش پیدا نشد." } }),
  );
  await page.goto("/account/orders/999");
  await expect(page.locator("p[role=alert]")).toContainText("سفارش پیدا نشد.");
  await expect(page.getByText("سفارش #1001", { exact: true })).toHaveCount(0);
});

test("variable product selections and quantity reach the saved cart", async ({
  page,
}) => {
  await mockStore(page);
  const variable = { ...product, id: 20, hasOptions: true };
  await page.route("**/api/woo/products", (route) =>
    route.fulfill({ json: { success: true, products: [variable] } }),
  );
  await page.route("**/api/commerce/products/20/variations", (route) =>
    route.fulfill({
      json: {
        attributes: [
          {
            key: "attribute_pa_color",
            name: "رنگ",
            options: [
              { value: "pink", label: "صورتی" },
              { value: "blue", label: "آبی" },
            ],
          },
        ],
        variations: [
          {
            id: 21,
            label: "صورتی",
            price: "250000",
            currency: "IRR",
            in_stock: true,
            purchasable: true,
            attributes: { attribute_pa_color: "pink" },
          },
          {
            id: 22,
            label: "رنگ دلخواه",
            price: "300000",
            currency: "IRR",
            in_stock: true,
            purchasable: true,
            attributes: { attribute_pa_color: "" },
            image: "/images/collection-necklaces.webp",
            weight: "۵ گرم",
          },
        ],
      },
    }),
  );
  await page.goto("/account");
  await page
    .getByRole("button", { name: /جستجو/ })
    .filter({ visible: true })
    .first()
    .click();
  await page
    .getByRole("searchbox", { name: "جستجوی محصولات", exact: true })
    .fill(variable.name);
  await page.getByRole("button", { name: variable.name, exact: true }).click();
  const productDialog = page.getByRole("dialog");
  await expect(productDialog.getByText("۲۵٬۰۰۰ تومان تا ۳۰٬۰۰۰ تومان", { exact: true })).toBeVisible();
  await expect(productDialog.getByRole("button", { name: "افزودن به سبد خرید", exact: true })).toBeDisabled();
  await page
    .getByRole("combobox", { name: "رنگ", exact: true })
    .selectOption("blue");
  await expect(productDialog.getByText("۳۰٬۰۰۰ تومان", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: variable.name, exact: true }))
    .toHaveAttribute("src", /collection-necklaces\.webp/);
  await expect(page.getByText("وزن مدل ۵ گرم", { exact: true })).toBeVisible();
  await page.getByRole("spinbutton", { name: "تعداد محصول", exact: true }).fill("2");
  const saved = page.waitForRequest(
    (request) =>
      request.url().endsWith("/api/commerce/cart") &&
      request.method() === "PUT" &&
      request
        .postDataJSON()
        .items.some(
          (item: { variation_id?: number }) => item.variation_id === 22,
        ),
  );
  await page
    .getByRole("button", { name: "افزودن به سبد خرید", exact: true })
    .click();
  const request = await saved;
  expect(request.postDataJSON().items).toContainEqual({
    id: 20,
    variation_id: 22,
    quantity: 2,
    attributes: { attribute_pa_color: "blue" },
  });
  await expect(page.getByText("رنگ: آبی", { exact: true })).toBeVisible();
});

test("checkout layout fits the viewport", async ({ page }) => {
  await mockStore(page);
  await page.goto("/checkout");
  await expect(
    page.getByRole("heading", { name: "اطلاعات گیرنده و ارسال" }),
  ).toBeVisible();
  const width = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(width.page).toBeLessThanOrEqual(width.viewport);
  await page.screenshot({
    path: `test-results/checkout-${test.info().project.name}.png`,
    fullPage: true,
  });
});

test("server routes reject foreign origins, arbitrary paths, and oversized JSON", async ({
  request,
  baseURL,
}) => {
  const foreign = await request.post("/api/commerce/auth/request", {
    headers: { Origin: "https://foreign.example" },
    data: { phone: "09121234567" },
  });
  expect(foreign.status()).toBe(403);
  const missing = await request.get("/api/commerce/customers/7");
  expect(missing.status()).toBe(404);
  const oversized = await request.post("/api/commerce/auth/request", {
    headers: { Origin: process.env.TEST_APP_ORIGIN || baseURL! },
    data: { phone: "a".repeat(40000) },
  });
  expect(oversized.status()).toBe(413);
});

test("guest checkout preserves a custom design and pays after a WooCommerce quote", async ({
  page,
}) => {
  await mockStore(page, false);
  const saved = {
    id: "a36b2367-7875-4446-a93a-c88f386fe2e5",
    savedAt: "2026-10-14T12:00:00Z",
    product: {
      ...product,
      name: "دستبند پایه",
      category: "bracelets",
      image: "/images/bracelet-bc-2.webp",
    },
    charms: [
      {
        instanceId: "original-charm",
        x: 300.25,
        y: 500.75,
        rotation: -27.5,
        charm: {
          id: "clover",
          name: "Clover",
          image: "/images/charms/clover.png",
          price: 10000,
        },
      },
      {
        instanceId: "another-charm",
        x: 35,
        y: 580,
        rotation: 35,
        charm: {
          id: "clover",
          name: "Clover",
          image: "/images/charms/clover.png",
          price: 10000,
        },
      },
    ],
  };
  const prepared = {
    ...saved.product,
    quantity: 1,
    price: 45000,
    design: { ...saved, version: 1 },
  };
  let sent: Record<string, unknown> | undefined;
  await page.addInitScript(
    (design) =>
      localStorage.setItem("wings.saved-designs.v1", JSON.stringify([design])),
    saved,
  );
  await page.route("**/api/commerce/designs/prepare", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ json: { item: prepared } });
  });
  await page.goto("/wishlist");
  await page
    .getByRole("button", { name: "افزودن طرح به سبد خرید", exact: true })
    .click();
  await expect(page.getByText("طرح شخصی · ۲ چارم")).toBeVisible();
  expect(sent).toMatchObject({
    id: 10,
    design: {
      version: 1,
      charms: [
        { x: 300.25, y: 500.75, rotation: -27.5 },
        { x: 35, y: 580, rotation: 35 },
      ],
    },
  });
  const checkoutRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/commerce/checkout/"))
      checkoutRequests.push(request.url());
  });
  await page
    .getByRole("link", { name: "ادامه و ثبت سفارش", exact: true })
    .click();
  const summary = page.getByRole("region", { name: "خلاصه سفارش" });
  await expect(summary.getByRole("heading", { name: `بیس ${saved.product.name}` })).toBeVisible();
  await expect(summary.getByText("Clover", { exact: true })).toHaveCount(1);
  await expect(summary.getByText("×۲", { exact: true })).toBeVisible();
  await expect(summary.getByText("۴۵٬۰۰۰ تومان", { exact: true }).last()).toBeVisible();
  expect(checkoutRequests).toEqual([]);
  const preview = summary.getByRole("img", { name: "پیش‌نمایش طرح" });
  await expect(preview).toBeVisible();
  const images = preview.locator("img");
  await expect(images).toHaveCount(3);
  const frame = (await preview.boundingBox())!;
  for (const image of await images.all()) {
    await expect(image).toHaveJSProperty("complete", true);
    expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    const bounds = (await image.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(frame.x);
    expect(bounds.y).toBeGreaterThanOrEqual(frame.y);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(frame.x + frame.width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(frame.y + frame.height);
  }
  const overlay = preview.locator("div[aria-hidden=true] div.absolute").first();
  await expect(overlay).toHaveCSS("transform-origin", /.+/);
  const style = await overlay.getAttribute("style");
  expect(style).toContain("rotate(-27.5deg)");
  expect(style).toContain("83.4583");

  const quoteId = "a".repeat(48);
  const gateway = "https://sep.shaparak.ir/OnlinePG/OnlinePG";
  const paymentToken = "test-sep-payment-token";
  const requestBodies: Record<string, unknown>[] = [];
  let gatewayPosts = 0;
  let paid = false;
  await page.route("**/api/commerce/checkout/online/quote", (route) => {
    const body = route.request().postDataJSON();
    requestBodies.push(body);
    const courier = body.address.city === "تهران";
    const rate = courier
      ? { id: "wings_courier", label: "اسنپ باکس (هزینه به عهدهٔ مشتری است)", cost: "0" }
      : { id: "wings_post", label: "ارسال با پست", cost: "1500000" };
    return route.fulfill({
      json: {
        id: quoteId,
        currency: "IRR",
        subtotal: "450000",
        discount: "0",
        tax: "0",
        shipping_total: rate.cost,
        total: courier ? "450000" : "1950000",
        shipping: [{
          package: 0,
          name: "بسته 1",
          selected: rate.id,
          rates: [rate],
        }],
        items: [],
      },
    });
  });
  const reply = (startPayment = false) => ({
    pending: false,
    order: {
      number: "1001",
      payment_url: null,
      payment_form: startPayment && !paid ? { action: gateway, token: paymentToken } : null,
      payment_retry: !paid,
      status_label: paid ? "در حال انجام" : "در انتظار پرداخت",
      items: paid ? [
        { id: 1, name: saved.product.name, quantity: 1 },
        { id: 2, name: "Clover", quantity: 2 },
      ] : undefined,
      paid,
    },
  });
  await page.route("**/api/commerce/checkout/online/order", (route) => {
    expect(route.request().postDataJSON()).toEqual({ quote_id: quoteId });
    return route.fulfill({ json: reply(true) });
  });
  await page.route("**/api/commerce/checkout/online/status", (route) => {
    expect(route.request().postDataJSON()).toEqual({ quote_id: quoteId });
    return route.fulfill({ json: reply() });
  });
  await page.route(gateway, (route) => {
    const request = route.request();
    expect(request.method()).toBe("POST");
    expect(new URLSearchParams(request.postData() ?? "").get("Token")).toBe(paymentToken);
    gatewayPosts += 1;
    return route.fulfill({ body: "SEP payment" });
  });

  await page.getByLabel("نام", { exact: true }).fill("نیلوفر");
  await page.getByLabel("نام خانوادگی").fill("احمدی");
  await page.getByLabel("شماره موبایل").fill("۰۹۱۲۱۲۳۴۵۶۷");
  await page.getByLabel("ایمیل دریافت رسید").fill("niloofar@example.com");
  await page.getByLabel("استان", { exact: true }).selectOption("THR");
  await page.getByLabel("شهر", { exact: true }).fill("تهران");
  await page.getByLabel("آدرس پستی، خیابان و پلاک").fill("خیابان بهار، پلاک ۱۰");
  await page.getByLabel("طبقه و واحد (اختیاری)").fill("واحد ۲");
  await page.getByLabel("کد پستی ده‌رقمی").fill("۱۲۳۴۵۶۷۸۹۰");
  await page.getByLabel("توضیح سفارش (اختیاری)").fill("بسته‌بندی هدیه");
  await page.getByLabel("کد تخفیف (اختیاری)").fill("WINGS");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "محاسبه هزینه ارسال و جمع سفارش" }).click();

  const total = summary.getByText("مبلغ نهایی", { exact: true }).locator("..");
  await expect(total).toContainText("۴۵٬۰۰۰ تومان");
  await expect(summary.getByText("ارسال با اسنپ باکس", { exact: true })).toBeVisible();
  await expect(summary.getByText("هزینهٔ ارسال طبق نرخ اسنپ باکس به عهدهٔ شماست.")).toBeVisible();
  expect(requestBodies[0]).toMatchObject({
    email: "niloofar@example.com",
    address: {
      first_name: "نیلوفر",
      last_name: "احمدی",
      phone: "09121234567",
      state: "THR",
      city: "تهران",
      address_1: "خیابان بهار، پلاک ۱۰",
      address_2: "واحد ۲",
      postcode: "1234567890",
    },
    note: "بسته‌بندی هدیه",
    coupon: "WINGS",
    terms: true,
    shipping_methods: [],
    items: [{ id: 10, quantity: 1, design: { version: 1 } }],
  });
  await page.getByLabel("شهر", { exact: true }).fill("شهریار");
  await page.getByRole("button", { name: "محاسبه هزینه ارسال و جمع سفارش" }).click();
  await expect(summary.getByText("هزینهٔ پست", { exact: true })).toBeVisible();
  await expect(summary.getByText("۱۵۰٬۰۰۰ تومان", { exact: true })).toBeVisible();
  await expect(total).toContainText("۱۹۵٬۰۰۰ تومان");
  expect(requestBodies[1]).toMatchObject({ address: { state: "THR", city: "شهریار" }, shipping_methods: [] });

  const paymentButton = page.getByRole("button", { name: "رفتن به درگاه", exact: true });
  await page.mouse.move(0, 0);
  await expect(paymentButton).toHaveCSS("background-color", "rgb(24, 112, 68)");
  await paymentButton.click();
  await expect(page).toHaveURL(gateway);
  expect(gatewayPosts).toBe(1);

  const receiptPath = `/checkout/success#${quoteId}`;
  await page.goto(receiptPath);
  await expect(page.getByText("پرداخت این سفارش هنوز تأیید نشده است.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "پرداخت موفقیت‌آمیز بود" })).toHaveCount(0);

  await page.goto("/checkout");
  await page.getByRole("button", { name: "ادامهٔ پرداخت" }).click();
  await expect(page).toHaveURL(gateway);
  expect(gatewayPosts).toBe(2);
  paid = true;
  await page.goto(receiptPath);
  const receipt = page.getByRole("region", { name: "پرداخت موفقیت‌آمیز بود" });
  await expect(receipt.getByText("1001", { exact: true })).toBeVisible();
  await expect(receipt.getByText(saved.product.name, { exact: true })).toBeVisible();
  await expect(receipt.getByRole("listitem").filter({ hasText: "Clover" })).toContainText("تعداد ۲");
  await expect(receipt.getByRole("link", { name: "پیگیری سفارش" })).toHaveAttribute("href", "/track-order");
  await page.goto("/checkout");
  await expect(page.getByText("سبد خرید شما خالی است.")).toBeVisible();
});

test("an outdated bridge does not block adding a design draft or lose it on reload", async ({
  page,
}) => {
  await mockStore(page);
  const saved = {
    id: "a36b2367-7875-4446-a93a-c88f386fe2e5",
    savedAt: "",
    product: { ...product, category: "necklace" },
    charms: [
      {
        instanceId: "original",
        x: 300.25,
        y: 500.75,
        rotation: -27.5,
        charm: {
          id: "clover",
          name: "Clover",
          image: "/images/charms/clover.png",
          price: 10000,
        },
      },
    ],
  };
  await page.addInitScript(
    (design) =>
      localStorage.setItem("wings.saved-designs.v1", JSON.stringify([design])),
    saved,
  );
  await page.route("**/api/commerce/designs/prepare", (route) =>
    route.fulfill({
      status: 404,
      json: { message: "هیچ مسیری منطبق با URL پیدا نشد." },
    }),
  );
  await page.route("**/api/commerce/cart", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({
          status: 503,
          json: { message: "افزونه باید به‌روزرسانی شود." },
        })
      : route.fulfill({ json: { items: [] } }),
  );
  await page.goto("/wishlist");
  await page
    .getByRole("button", { name: "افزودن طرح به سبد خرید", exact: true })
    .click();
  await expect(page.getByText("طرح شخصی · ۱ چارم")).toBeVisible();
  await expect(page.getByText("قیمت در انتظار تأیید فروشگاه")).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByText("طرح شخصی · ۱ چارم")).toBeVisible();
  await expect(page.getByText("قیمت در انتظار تأیید فروشگاه")).toBeVisible();
  await page.getByRole("link", { name: "ادامه و ثبت سفارش" }).click();
  await expect(page.getByText("قیمت در انتظار تأیید فروشگاه")).toBeVisible();
  await expect(page.getByText("جمع کالاها", { exact: true })).toHaveCount(0);
  await expect(page.getByText("پس از تأیید قیمت سفارش", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: /ارسال با پیک/ }).check();
  await expect(page.getByText("پس از تأیید قیمت سفارش", { exact: true })).toBeVisible();
});
