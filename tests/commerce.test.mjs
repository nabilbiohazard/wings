import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import Parser from "php-parser";
import { isAllowedRequestOrigin } from "../lib/request-origin.ts";
import { matchesProductCategory } from "../lib/products.ts";
import {
  charmCategoryIds,
  hasMiddleCharmTag,
  isCharmCategory,
  isCharmProduct,
} from "../lib/charm-products.ts";
import {
  normalizePhone,
  digits,
  cartKey,
  validCart,
  money,
  formatOrderDate,
  variationPriceRange,
  cartPayload,
} from "../lib/commerce-types.ts";
import {
  findVariationImage,
  isImageAttribute,
  isVariationCatalogue,
  matchesVariation,
  twoColorOptions,
} from "../lib/product-variations.ts";

test("the variation catalogue rejects a broken options response and supports empty PHP attribute maps", () => {
  const color = { key: "attribute_pa_color", name: "Color", options: [{ value: "gold", label: "Gold" }] };
  const variation = { id: 21, label: "Gold", price: "150000", currency: "IRR", in_stock: true, purchasable: true, attributes: [] };

  assert.equal(isVariationCatalogue({ attributes: [color], variations: [variation], defaults: {} }), true);
  assert.equal(isVariationCatalogue({ attributes: [color], variations: [] }), true);
  assert.equal(isVariationCatalogue({ attributes: [{ ...color, options: null }], variations: [variation] }), false);
  assert.equal(isVariationCatalogue({ attributes: [color], variations: [{ ...variation, attributes: null }] }), false);
  assert.equal(isVariationCatalogue({}), false);
});

test("middle charm compatibility recognizes the internal WooCommerce tag", () => {
  assert.equal(hasMiddleCharmTag([{ name: "چارم‌های میانی" }]), true);
  assert.equal(hasMiddleCharmTag([{ name: "چارم های میانی میخورن" }]), true);
  assert.equal(hasMiddleCharmTag([{ slug: encodeURIComponent("چارم-های-ميانی") }]), true);
  assert.equal(hasMiddleCharmTag([{ slug: "middle-charms" }]), true);
  assert.equal(hasMiddleCharmTag([{ slug: "middel-charm" }]), true);
  assert.equal(hasMiddleCharmTag([{ name: "چارم‌ها" }, { slug: "not-middle-charms" }]), false);
  assert.equal(hasMiddleCharmTag(), false);
});

test("only two distinct color-only variations share a studio card", () => {
  const gold = { attributes: [{ name: "رنگ", option: "طلایی" }] };
  const silver = { attributes: [{ name: "Color", option: "نقره‌ای" }] };
  const large = { name: "اندازه", option: "بزرگ" };
  assert.deepEqual(twoColorOptions([gold, silver]), ["طلایی", "نقره‌ای"]);
  assert.deepEqual(twoColorOptions([gold, { attributes: [{ name: "Finish", slug: "pa_colour", option: "Silver" }] }]), ["طلایی", "Silver"]);
  assert.equal(twoColorOptions([gold, { attributes: [large] }]), undefined);
  assert.equal(twoColorOptions([gold, { attributes: [...silver.attributes, large] }]), undefined);
  assert.equal(twoColorOptions([gold, silver, gold]), undefined);
  assert.equal(twoColorOptions([gold, gold]), undefined);
  assert.equal(twoColorOptions([gold, { attributes: [{ name: "Color", option: "" }] }]), undefined);
});

test("shop collection filters match WooCommerce slugs and category names", () => {
  const necklace = { category: encodeURIComponent("گردنبند") };
  const bracelet = {
    category: "new-arrivals",
    categories: [{ id: 8, slug: "b-collection", name: "دستبند" }],
  };
  const ring = {
    category: "new-arrivals",
    categories: [{ id: 9, slug: "rings", name: "انگشتر" }],
  };
  const charm = { category: encodeURIComponent("چارم‌ها") };

  assert.equal(matchesProductCategory(necklace, "necklace"), true);
  assert.equal(matchesProductCategory(bracelet, "bracelet"), true);
  assert.equal(matchesProductCategory(bracelet, "b-collection"), true);
  assert.equal(matchesProductCategory(ring, "rings"), true);
  assert.equal(matchesProductCategory(ring, "charms"), false);
  assert.equal(matchesProductCategory(charm, "rings"), false);
  assert.equal(matchesProductCategory(charm, "charms"), true);
  assert.equal(matchesProductCategory(charm, "چارم‌ها"), true);
  assert.equal(matchesProductCategory(bracelet, "charms"), false);
  assert.equal(matchesProductCategory(necklace, "all"), true);
});

test("color and material choose the gallery photo independently of size", () => {
  const attributes = [
    { key: "attribute_pa_color", name: "رنگ", options: [] },
    { key: "attribute_local", name: "جنس فلز", options: [] },
    { key: "attribute_pa_size", name: "سایز", options: [] },
  ];
  const [color, material, size] = attributes.map(({ key }) => key);
  const imageAttributes = attributes.filter(isImageAttribute);
  assert.deepEqual(imageAttributes.map(({ key }) => key), [color, material]);
  const variants = [
    { id: 1, image: "/generic.webp", attributes: { [color]: "", [material]: "" } },
    { id: 2, image: "/red-steel.webp", attributes: { [color]: "red", [material]: "steel", [size]: "small" } },
    { id: 3, image: "/red-steel-large.webp", attributes: { [color]: "red", [material]: "steel", [size]: "large" } },
    { id: 4, image: "/red-silver.webp", attributes: { [color]: "red", [material]: "silver", [size]: "small" } },
    { id: 5, image: "/blue-silver.webp", attributes: { [color]: "blue", [material]: "silver", [size]: "small" } },
  ];
  const preview = (selection) => findVariationImage(variants, imageAttributes, selection);
  assert.equal(preview({ [size]: "large" }), undefined);
  assert.equal(preview({ [color]: "red" }), "/red-steel.webp");
  assert.equal(preview({ [material]: "silver" }), "/red-silver.webp");
  assert.equal(preview({ [color]: "blue", [material]: "silver" }), "/blue-silver.webp");
  const selection = { [color]: "red", [material]: "steel", [size]: "large" };
  assert.equal(preview(selection), "/red-steel.webp");
  assert.equal(variants.slice(1).find((variant) => matchesVariation(variant, attributes, selection))?.id, 3);
  assert.equal(findVariationImage(variants.slice(1), imageAttributes, { [color]: "blue", [material]: "steel" }), undefined);
});

test("commerce accepts the current development origin and enforces the production origin", () => {
  const configured = "https://shop.example";
  const request = (origin) =>
    new Request("http://localhost:3000/api/commerce/designs/prepare", {
      headers: origin ? { origin } : {},
    });
  assert.equal(
    isAllowedRequestOrigin(request("http://localhost:3000"), configured, true),
    true,
  );
  for (const origin of [
    undefined,
    "https://foreign.example",
    "http://localhost:3001",
  ]) {
    assert.equal(
      isAllowedRequestOrigin(request(origin), configured, true),
      false,
    );
  }
  assert.equal(
    isAllowedRequestOrigin(request("http://localhost:3000"), configured, false),
    false,
  );
  assert.equal(
    isAllowedRequestOrigin(request(configured), configured, false),
    true,
  );
  assert.equal(
    isAllowedRequestOrigin(request("http://localhost:3000"), undefined, false),
    false,
  );
});

test("normalizes Persian, Arabic, national and international mobile numbers", () => {
  for (const input of [
    "۰۹۱۲۱۲۳۴۵۶۷",
    "٠٩١٢١٢٣٤٥٦٧",
    "+98 912 123 4567",
    "00989121234567",
    "989121234567",
    "09121234567",
  ]) {
    assert.equal(normalizePhone(input), "09121234567");
  }
  for (const input of [
    "0912",
    "02112345678",
    "091212345670",
    "+12345678900",
    "x09121234567",
  ])
    assert.equal(normalizePhone(input), null);
  assert.equal(digits("۱۲٣۴"), "1234");
});

test("stored cart rejects corrupt quantities, prices, and product IDs", () => {
  const item = {
    id: 10,
    name: "گردنبند",
    image: "",
    quantity: 2,
    price: 20000,
  };
  const items = validCart([
    item,
    { ...item, id: 11, quantity: -1 },
    { ...item, id: 12, quantity: 100 },
    { ...item, id: "13" },
    { ...item, id: 14, price: NaN },
    { ...item, id: 15, variation_id: -5 },
    { ...item, id: 10, variation_id: 51 },
  ]);
  assert.equal(items.length, 2);
  assert.notEqual(cartKey(items[0]), cartKey(items[1]));
  assert.deepEqual(validCart(null), []);
  assert.equal(validCart([item, { ...item, quantity: 3 }]).length, 1);
});

test("WooCommerce decimal amounts convert rial exactly once", () => {
  assert.equal(money("250000", "IRR"), money("25000", "IRT"));
  assert.match(money("125.50", "USD"), /USD$/);
});

test("variable product price collapses equal prices and prefers in-stock models", () => {
  const gold = { price: "250000", currency: "IRR", in_stock: true, purchasable: true };
  const silver = { ...gold, price: "300000" };
  const soldOut = { ...gold, price: "150000", in_stock: false };
  const unpriced = { ...gold, price: "" };
  assert.equal(variationPriceRange([gold, gold, soldOut, unpriced]), money(250000));
  assert.equal(variationPriceRange([silver, gold]), `${money(250000)} تا ${money(300000)}`);
  assert.equal(variationPriceRange([soldOut, unpriced]), money(150000));
  assert.equal(variationPriceRange([unpriced, { ...gold, price: "NaN" }]), undefined);
  assert.equal(variationPriceRange([{ ...gold, price: "0" }]), money(0));
});

test("order dates preserve the WooCommerce calendar day across midnight", () => {
  assert.equal(formatOrderDate("2025-03-20T23:59:00+00:00"), "۱۴۰۳/۱۲/۳۰");
  assert.equal(formatOrderDate("2025-03-21T00:00:00+00:00"), "۱۴۰۴/۰۱/۰۱");
  assert.equal(formatOrderDate("2025-03-21T00:00:00+03:30"), "۱۴۰۴/۰۱/۰۱");
  assert.equal(formatOrderDate("2025-02-30T00:00:00+00:00"), "—");
  assert.equal(formatOrderDate(""), "—");
});

test("WordPress plugin parses with the declared PHP 7.4 minimum", () => {
  const parser = new Parser({
    parser: { phpVersion: "7.4" },
    ast: { withPositions: true },
  });
  const ast = parser.parseCode(
    fs.readFileSync(
      new URL(
        "../wordpress/wings-commerce/wings-commerce.php",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assert.ok(ast.children.length > 0);
  parser.parseCode(
    fs.readFileSync(
      new URL("../wordpress/wings-commerce/designs.php", import.meta.url),
      "utf8",
    ),
  );
});

test("design identity, placements and stacking order survive cart persistence without merging plain products", () => {
  const product = {
    id: 10,
    name: "گردنبند",
    slug: "necklace",
    category: "necklace",
    image: "/images/necklace.png",
    price: 25000,
  };
  const design = {
    version: 1,
    id: "saved",
    savedAt: "",
    product,
    charms: [
      {
        instanceId: "first",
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
  const item = { ...product, quantity: 1, price: 35000, design };
  const other = structuredClone(item);
  other.design.charms[0].x = 301.25;
  assert.notEqual(cartKey(item), cartKey(other));
  assert.notEqual(cartKey(item), cartKey({ ...item, design: undefined }));
  const restored = validCart(
    JSON.parse(JSON.stringify([item, other, { ...item, design: undefined }])),
  );
  assert.equal(restored.length, 3);
  assert.equal(restored[0].design.charms[0].rotation, -27.5);
  const payload = cartPayload(restored[0]);
  assert.equal(payload.design.charms[0].x, 300.25);
  assert.equal(payload.design.charms[0].charm.price, undefined);
  item.design.charms[0].x = 400;
  assert.equal(restored[0].design.charms[0].x, 300.25);
});

test("server and designer use the same charm artwork catalogue", () => {
  const frontend = JSON.parse(
    fs.readFileSync(
      new URL("../lib/charm-catalogue.json", import.meta.url),
      "utf8",
    ),
  );
  const backend = JSON.parse(
    fs.readFileSync(
      new URL(
        "../wordpress/wings-commerce/charm-catalogue.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assert.deepEqual(frontend, backend);
});

test("WooCommerce charm category detection includes descendants and excludes unrelated products", () => {
  assert.equal(isCharmCategory("چارم‌ها"), true);
  assert.equal(isCharmCategory("%DA%86%D8%A7%D8%B1%D9%85"), true);
  assert.equal(isCharmCategory("charms"), true);
  assert.equal(isCharmCategory("گردنبند با چارم"), false);
  const ids = charmCategoryIds([
    { id: 100, name: "چارم", slug: "charms", parent: 0 },
    { id: 101, name: "فلزی", slug: "metal", parent: 100 },
    { id: 102, name: "طلایی", slug: "gold", parent: 101 },
    { id: 200, name: "لباس", slug: "clothing", parent: 0 },
  ]);
  assert.deepEqual([...ids].sort(), [100, 101, 102]);
  assert.equal(
    isCharmProduct(
      {
        category: "metal",
        categories: [{ id: 101, name: "فلزی", slug: "metal" }],
      },
      ids,
    ),
    true,
  );
  assert.equal(
    isCharmProduct(
      {
        category: "clothing",
        categories: [{ id: 200, name: "لباس", slug: "clothing" }],
      },
      ids,
    ),
    false,
  );
});
