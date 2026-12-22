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
const { toDesignProduct } = require("../lib/design-products.ts");
const { isCharmCompatibleWithBase } = require("../lib/charm-products.ts");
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

test("the layout image is used by the designer while store photos stay in gallery order", () => {
  const productImage = "https://example.org/product.webp";
  const detailImage = "https://example.org/detail.webp";
  const product = mapWooProduct(
    {
      id: 88,
      name: "BC-2",
      sku: "BC-2",
      price: "9900",
      images: [{ src: productImage }, { src: detailImage }],
      meta_data: [{ key: "_wings_charm_layout", value: layout }],
    },
    "IRR",
  );
  assert.equal(product.image, productImage);
  assert.deepEqual(product.images, [productImage, detailImage]);
  const designProduct = toDesignProduct(product);
  assert.equal(designProduct.image, layout.image);
  assert.equal(designProduct.productImage, productImage);
  assert.deepEqual(placementSlots(product), layout.slots);
  assert.equal(
    nearestSlot(placementSlots(product), { x: 380, y: 470 }).rotation,
    20,
  );
  assert.equal(placementSlots({ name: "BC-2" }), undefined);
  assert.equal(placementSlots({ name: "BC-1" }), undefined);
});

test("a layout without a separate image uses the current product photo", () => {
  const raw = {
    id: 89,
    name: "Necklace",
    meta_data: [{ key: "_wings_charm_layout", value: { ...layout, image: "" } }],
  };
  for (const src of ["https://example.org/featured.webp", "https://example.org/new-featured.webp"]) {
    const product = mapWooProduct({ ...raw, images: [{ src }] }, "IRT");
    assert.equal(product.charmLayout.image, src);
    assert.equal(toDesignProduct(product).image, src);
  }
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

test("the builder applies a base's hidden charms on top of middle-charm rules", () => {
  const raw = { id: 88, wings_hidden_charm_product_ids: [12, 12, 15, 0, "22"] };
  const first = toDesignProduct(mapWooProduct(raw, "IRT"), true);
  const second = toDesignProduct(mapWooProduct({ id: 89 }, "IRT"), true);
  const untagged = toDesignProduct(mapWooProduct({ id: 90 }, "IRT"));
  const middle = { product_id: 12, middleCharm: true };
  const variation = { product_id: 16, parentProductId: 15 };

  assert.deepEqual(first.hiddenCharmProductIds, [12, 15]);
  assert.equal(isCharmCompatibleWithBase(middle, first), false);
  assert.equal(isCharmCompatibleWithBase(variation, first), false);
  assert.equal(isCharmCompatibleWithBase({ product_id: 22 }, first), true);
  assert.equal(isCharmCompatibleWithBase(middle, second), true);
  assert.equal(isCharmCompatibleWithBase(variation, second), true);
  assert.equal(isCharmCompatibleWithBase(middle, untagged), false);
  assert.equal(isCharmCompatibleWithBase(variation, untagged), true);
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
  for (const file of ["wings-charm-visibility.php", "admin.php"])
    parser.parseCode(
      fs.readFileSync(`wordpress/wings-charm-visibility/${file}`, "utf8"),
      file,
    );
});
