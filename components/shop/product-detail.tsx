"use client";

import type { ReactNode } from "react";
import { ProductPurchase } from "@/components/commerce/product-purchase";
import { ProductGallery } from "./product-gallery";
import type { Product } from "@/lib/types";

export function ProductDetail({
  product,
  beforePurchase,
  children,
}: {
  product: Pick<
    Product,
    "id" | "name" | "price" | "image" | "images" | "hasOptions" | "isInStock" | "isPurchasable"
  >;
  beforePurchase: ReactNode;
  children: ReactNode;
}) {
  return (
    <ProductPurchase
      product={product}
      imageOptions
      renderLayout={(controls, previewImage, imageSelectionKey) => (
        <div className="grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16 xl:gap-24">
          <ProductGallery
            key={imageSelectionKey}
            images={previewImage ? [previewImage, ...product.images] : product.images}
            fallbackImage={product.image}
            productName={product.name}
          />
          <div className="relative">
            <div className="lg:sticky lg:top-[170px]">
              {beforePurchase}
              <div className="mt-8">{controls}</div>
              {children}
            </div>
          </div>
        </div>
      )}
    />
  );
}
