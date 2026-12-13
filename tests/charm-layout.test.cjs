const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) =>
  module._compile(
    ts.transpile(fs.readFileSync(filename, "utf8"), {
      module: ts.ModuleKind.CommonJS,
    }),
    filename,
  );
const {
  parseCharmLayout,
  placementSlots,
  nearestSlot,
} = require("../lib/charm-layout.ts");
const { mapWooProduct } = require("../lib/woo-mapper.ts");
const Parser = require("php-parser");
const layout = {
  version: 1,
  image: "https://example.org/bracelet.webp",
  maxCharms: 2,
  slots: [
    { x: 100, y: 200 },
    { x: 400, y: 500, rotation: 20 },
  ],
};

test("saved layouts control images and snap to the closest slot", () => {
  const product = mapWooProduct(
    {
      id: 88,
      name: "BC-2",
      sku: "BC-2",
      price: "9900",
      meta_data: [{ key: "_wings_charm_layout", value: layout }],
    },
    "IRR",
  );
  assert.equal(product.image, layout.image);
  assert.deepEqual(placementSlots(product), layout.slots);
  assert.equal(
    nearestSlot(placementSlots(product), { x: 380, y: 470 }).rotation,
    20,
  );
  assert.equal(placementSlots({ name: "BC-2" }), undefined);
  assert.equal(placementSlots({ name: "BC-1" }), undefined);
});

test("WooCommerce decimal prices are converted only when the currency is rial", () => {
  const raw = {
    id: 974,
    price: "50000000",
    regular_price: "55000000",
    sale_price: "50000000",
    on_sale: true,
  };
  for (const [currency, expected] of [
    ["IRT", [50_000_000, 55_000_000, 50_000_000]],
    ["IRR", [5_000_000, 5_500_000, 5_000_000]],
  ]) {
    const { price, regularPrice, salePrice } = mapWooProduct(raw, currency);
    assert.deepEqual([price, regularPrice, salePrice], expected);
  }
});

test("malformed, duplicate, and out-of-range saved layouts are rejected", () => {
  for (const value of [
    null,
    {},
    { ...layout, version: 2 },
    { ...layout, maxCharms: 3 },
    { ...layout, slots: [] },
    { ...layout, image: "javascript:alert(1)" },
    { ...layout, slots: [{ x: -1, y: 20 }] },
    { ...layout, slots: [{ x: 20, y: Infinity }] },
    { ...layout, slots: [layout.slots[0], layout.slots[0]] },
    { ...layout, slots: [{ x: 1, y: 2, rotation: NaN }] },
  ])
    assert.equal(parseCharmLayout(value), undefined);
});

test("WordPress plugin PHP files parse successfully", () => {
  const parser = new Parser({ parser: { phpVersion: "7.4" } });
  for (const file of ["charm-layouts.php", "designs.php", "wings-commerce.php"])
    parser.parseCode(
      fs.readFileSync(`wordpress/wings-commerce/${file}`, "utf8"),
      file,
    );
  for (const file of ["wings-charm-anchor.php", "editor.php"])
    parser.parseCode(
      fs.readFileSync(`wordpress/wings-charm-anchor/${file}`, "utf8"),
      file,
    );
});
