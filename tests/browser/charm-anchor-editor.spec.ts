import { expect, test } from "@playwright/test";
import fs from "node:fs";

const plugin = "wordpress/wings-charm-anchor";

test("admin removes the background, aligns the charm, and reopens its saved anchor", async ({
  page,
  isMobile,
}) => {
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">
    <rect width="200" height="200" fill="white"/>
    <rect x="90" y="55" width="30" height="77" rx="12" fill="#c08d22"/>
    <circle cx="105" cy="55" r="9" fill="#d50d22"/>
  </svg>`;
  let image =
    "data:image/svg+xml;base64," + Buffer.from(source).toString("base64");
  let attachment = { x: 50, y: 30 };
  let media = 0;
  let uploads = 0;
  let featured = 0;
  let featuredUploads = 0;
  let productImage = "";
  let scale: number | undefined;
  const template = fs.readFileSync(`${plugin}/editor.php`, "utf8");
  const css = fs.readFileSync(`${plugin}/assets/editor.css`, "utf8");
  const js = fs.readFileSync(`${plugin}/assets/editor.js`, "utf8");
  await page.route("https://anchor.test/editor", (route) => {
    const config = JSON.stringify({
      url: "/save",
      nonce: "test",
      size: 1024,
      designerAnchor: { x: 50, y: 30 },
      scale: { min: 25, max: 200, default: 100 },
      charms: [
        {
          id: 42,
          name: "Gold charm",
          image,
          media,
          attachment,
          featured,
          scale,
        },
      ],
    }).replaceAll('"', "&quot;");
    const html = template
      .replace("<?php defined('ABSPATH') || exit; ?>", "")
      .replace("<?php echo esc_attr(wp_json_encode($config)); ?>", config);
    return route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style>${html}<script>${js}</script>`,
    });
  });
  await page.route("https://anchor.test/save", async (route) => {
    const request = route.request();
    const data = await new Response(new Uint8Array(request.postDataBuffer()!), {
      headers: { "content-type": request.headers()["content-type"] },
    }).formData();
    expect(data.get("product")).toBe("42");
    expect(data.get("media")).toBe(String(media));
    expect(data.get("featured")).toBe(String(featured));
    attachment = { x: Number(data.get("x")), y: Number(data.get("y")) };
    scale = Number(data.get("scale"));
    const aligned = data.get("product_image") as File | null;
    if (aligned) {
      expect(aligned.type).toBe("image/webp");
      featured = 100 + ++featuredUploads;
      productImage =
        "data:image/webp;base64," +
        Buffer.from(await aligned.arrayBuffer()).toString("base64");
    }
    const artwork = data.get("artwork") as File | null;
    if (artwork) {
      uploads++;
      expect(artwork.type).toBe("image/webp");
      image =
        "data:image/webp;base64," +
        Buffer.from(await artwork.arrayBuffer()).toString("base64");
      media = 90;
    }
    await route.fulfill({
      json: {
        success: true,
        data: { image, media, attachment, featured, scale },
      },
    });
  });
  await page.goto("https://anchor.test/editor");
  const canvas = page.getByLabel("Charm artwork");
  const stage = page.getByRole("group", { name: "Charm alignment canvas" });
  await expect(canvas).toBeVisible();
  const pixel = (x: number, y: number) =>
    canvas.evaluate(
      (element: HTMLCanvasElement, { x, y }) =>
        Array.from(element.getContext("2d")!.getImageData(x, y, 1, 1).data),
      { x, y },
    );
  await page.getByLabel("Remove color").check();
  await canvas.click({ position: { x: 10, y: 10 } });
  expect(await pixel(15, 15)).toEqual([0, 0, 0, 0]);
  expect((await pixel(538, 283))[3]).toBe(255);
  await page.getByRole("button", { name: "Undo" }).click();
  expect(await pixel(15, 15)).toEqual([255, 255, 255, 255]);
  await canvas.click({ position: { x: 10, y: 10 } });

  await page.getByLabel("Move charm").check();
  await canvas.scrollIntoViewIfNeeded();
  const target = await page.locator(".wings-anchor-target").boundingBox();
  const artwork = await canvas.boundingBox();
  if (!target || !artwork) throw new Error("Missing alignment canvas");
  const start = {
    x: artwork.x + artwork.width * 0.525,
    y: artwork.y + artwork.height * 0.275,
  };
  const end = {
    x: target.x + target.width / 2,
    y: target.y + target.height / 2,
  };
  if (isMobile) {
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [start],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [end],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await session.detach();
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await page.mouse.up();
  }
  await page.getByRole("button", { name: "Save WebP and anchor" }).click();
  await expect(page.getByRole("status")).toContainText("Saved.");
  expect(attachment.x).toBeCloseTo(52.5, isMobile ? 0 : 1);
  expect(attachment.y).toBeCloseTo(27.5, isMobile ? 0 : 1);
  expect(uploads).toBe(1);
  expect(featuredUploads).toBe(1);
  const measureProductImage = () =>
    page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = image.naturalWidth;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      ).data;
      let x = 0,
        y = 0,
        count = 0;
      for (let pixel = 0; pixel < pixels.length / 4; pixel++) {
        const offset = pixel * 4;
        if (
          pixels[offset + 3] < 240 ||
          pixels[offset] < 180 ||
          pixels[offset + 1] > 45
        )
          continue;
        x += pixel % canvas.width;
        y += Math.floor(pixel / canvas.width);
        count++;
      }
      return {
        x: x / count,
        y: y / count,
        count,
        alpha: pixels[3],
        size: canvas.width,
      };
    }, productImage);
  const featuredPixels = await measureProductImage();
  expect(featuredPixels.size).toBe(1024);
  expect(featuredPixels.alpha).toBe(0);
  expect(Math.abs(featuredPixels.x - 512)).toBeLessThan(5);
  expect(Math.abs(featuredPixels.y - 307)).toBeLessThan(5);

  // A save made before the product-image update already has editable artwork.
  featured = 0;
  scale = undefined;
  await page.reload();
  await expect(page.getByRole("status")).toContainText(
    "Saved WebP and anchor loaded.",
  );
  expect(await pixel(15, 15)).toEqual([0, 0, 0, 0]);
  await page.getByRole("button", { name: "Save WebP and anchor" }).click();
  await expect(page.getByRole("status")).toContainText(
    "The WooCommerce product image was updated.",
  );
  expect(featuredUploads).toBe(2);
  expect(uploads).toBe(1);

  const previous = attachment.x;
  await stage.press("ArrowRight");
  await page.getByRole("button", { name: "Save WebP and anchor" }).click();
  await expect(page.getByRole("status")).toContainText("Saved.");
  expect(attachment.x).toBeCloseTo(previous - 0.1, 4);
  expect(uploads).toBe(1);
  expect(featuredUploads).toBe(3);

  const slider = page.getByRole("slider", { name: "Charm size" });
  await expect(slider).toHaveValue("100");
  const baseWidth = (await canvas.boundingBox())!.width;
  await slider.press("End");
  await expect(slider).toHaveValue("200");
  expect((await canvas.boundingBox())!.width).toBeGreaterThan(baseWidth);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(slider).toHaveValue("100");

  const savedAnchor = { ...attachment };
  await slider.press("End");
  await expect(page.locator("#wings-anchor-scale-limit")).toBeVisible();
  await page.getByRole("button", { name: "Save WebP and anchor" }).click();
  await expect(page.getByRole("status")).toContainText("Saved.");
  expect(attachment).toEqual(savedAnchor);
  expect(scale).toBe(200);
  const bigger = await measureProductImage();
  expect(bigger.count).toBeGreaterThan(featuredPixels.count * 2);
  expect(Math.abs(bigger.x - 512)).toBeLessThan(8);
  expect(Math.abs(bigger.y - 307)).toBeLessThan(8);

  await slider.press("Home");
  expect((await canvas.boundingBox())!.width).toBeLessThan(baseWidth);
  await page.getByRole("button", { name: "Save WebP and anchor" }).click();
  await expect(page.getByRole("status")).toContainText("Saved.");
  expect(attachment).toEqual(savedAnchor);
  expect(scale).toBe(25);
  const smaller = await measureProductImage();
  expect(smaller.count).toBeLessThan(featuredPixels.count / 4);
  expect(Math.abs(smaller.x - 512)).toBeLessThan(5);
  expect(Math.abs(smaller.y - 307)).toBeLessThan(5);
  expect(uploads).toBe(1);
  expect(featuredUploads).toBe(5);
  await page.reload();
  await expect(slider).toHaveValue("25");
  await expect(slider).toHaveAttribute("aria-valuetext", "25%");
});
