import { expect, test } from "@playwright/test";

test("the design link shows the Wings loader while navigation is pending", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let releaseNavigation!: () => void;
  const holdNavigation = new Promise<void>((resolve) => {
    releaseNavigation = resolve;
  });
  await page.route((url) => url.pathname === "/custom-design", async (route) => {
    const headers = route.request().headers();
    if (headers.rsc && !headers["next-router-prefetch"]) await holdNavigation;
    await route.continue();
  });

  const link = page.locator("#build-your-own a");
  try {
    await page.goto("/");
    await expect(link.getByText("WINGS", { exact: true })).toHaveCount(0);
    await link.click();
    await expect(link.getByText("WINGS", { exact: true })).toBeVisible();
    await expect(link.locator('[aria-live="polite"]')).toHaveText("در حال باز کردن استودیوی طراحی…");
  } finally {
    releaseNavigation();
  }
  await expect(page).toHaveURL(/\/custom-design$/);
  await expect(page.getByText("در حال باز کردن استودیوی طراحی…", { exact: true })).toHaveCount(0);
});

test("the homepage uses the saved charm selection and order for each collection", async ({ page }) => {
  await page.route("**/api/woo/charm-collections", (route) => route.fulfill({
    json: { collections: {
      sea: [
        { id: 21, name: "چارم صدف", slug: "shell-charm", image: "/images/shell.png" },
        { id: 13, name: "چارم موج", slug: "wave-charm", image: "" },
      ],
      garden: [],
      love: [{ id: 34, name: "چارم قلب", slug: "heart-charm", image: "" }],
    } },
  }));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const section = page.locator("#charms");
  const panel = section.getByRole("tabpanel");
  const options = panel.getByRole("group").getByRole("button");
  await expect(options).toHaveText(["چارم صدف", "چارم موج"]);
  await expect(options.first().locator("img")).toHaveAttribute("src", "/images/shell.png");
  await expect(panel.getByRole("link", { name: "مشاهدهٔ محصول" })).toHaveAttribute("href", "/shop/shell-charm");
  await options.last().click();
  await expect(panel.getByRole("status")).toHaveText("پیش‌نمایش طرح: چارم موج");
  await expect(panel.getByRole("link", { name: "مشاهدهٔ محصول" })).toHaveAttribute("href", "/shop/wave-charm");

  await section.getByRole("tab", { name: /طبیعت/ }).click();
  await expect(panel.getByRole("status")).toHaveText("فعلاً چارمی برای این کالکشن انتخاب نشده.");
  await expect(options).toHaveCount(0);

  await section.getByRole("tab", { name: /love/i }).click();
  await expect(options).toHaveText(["چارم قلب"]);
  await section.getByRole("tab", { name: /night/i }).click();
  await expect(options.first()).toHaveText("ماه طلایی");
});

test("homepage filters request products from the selected WooCommerce category", async ({ page }) => {
  const productsByCategory: Record<string, string> = {
    all: "محصول جدید فروشگاه",
    necklace: "گردنبند زنجیری",
    bracelet: "دستبند مهره‌ای",
    charms: "چارم قلب",
    rings: "انگشتر شکوفه",
  };
  await page.route(/\/api\/woo\/products(?:\?|$)/, (route) => {
    const category = new URL(route.request().url()).searchParams.get("category") ?? "all";
    const name = productsByCategory[category];
    const products = name ? [{
      id: Object.keys(productsByCategory).indexOf(category) + 1,
      slug: `test-${category}`,
      name,
      category,
      price: 250_000,
      image: "",
      images: [],
      isInStock: true,
    }] : [];
    products.push({
      id: 100,
      slug: "out-of-stock",
      name: "محصول ناموجود",
      category,
      price: 250_000,
      image: "",
      images: [],
      isInStock: false,
    });
    return route.fulfill({ json: { success: true, products } });
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const filters = page.getByRole("group", { name: "دسته‌بندی محصولات" });
  const cards = page.locator("#arrivals-products");
  const headings = cards.getByRole("heading", { level: 3 });
  await expect(filters.getByRole("button")).toHaveText([
    "همه", "گردبند", "دستبند", "چارم", "انگشتر", "گوشواره",
  ]);
  await expect(headings).toHaveText([productsByCategory.all]);

  for (const [label, category] of [
    ["گردبند", "necklace"], ["دستبند", "bracelet"], ["چارم", "charms"], ["انگشتر", "rings"],
  ]) {
    const filter = filters.getByRole("button", { name: label, exact: true });
    await filter.click();
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(headings).toHaveText([productsByCategory[category]]);
  }

  await filters.getByRole("button", { name: "گوشواره" }).click();
  await expect(cards.getByRole("status")).toHaveText("فعلاً محصولی در این دسته نیست.");
  await expect(headings).toHaveCount(0);
  await expect(cards.locator(".swiper-slide")).toHaveCount(0);

  await filters.getByRole("button", { name: "همه", exact: true }).click();
  await expect(headings).toHaveText([productsByCategory.all]);
});

test("the hero starts its video after the poster loads", async ({ page, isMobile }) => {
  const poster = isMobile ? "home-hero-mobile.webp" : "home-hero.webp";
  const film = isMobile ? "home-hero-mobile.mp4" : "videoplayback.mp4";

  let releasePoster!: () => void;
  const holdPoster = new Promise<void>((resolve) => {
    releasePoster = resolve;
  });
  await page.route(`**/images/${poster}`, async (route) => {
    await holdPoster;
    await route.continue();
  });

  const hero = page.locator("main > section").first();
  const video = hero.locator("video");
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(hero.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await video.getAttribute("src")).toBeNull();
  } finally {
    releasePoster();
  }

  await expect(video).toHaveAttribute("src", `/videos/${film}`);
  await expect.poll(() =>
    video.evaluate((element: HTMLVideoElement) =>
      element.muted && element.playsInline && !element.paused && element.currentTime > 0,
    ),
  ).toBe(true);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() =>
    video.evaluate((element: HTMLVideoElement) => element.paused),
  ).toBe(true);
});
