"use client";

import Image from "next/image";
import type { SavedDesign } from "@/lib/saved-designs";
import { ATTACHMENT_POINTS } from "./Placedcharmitem";

const charmWidth = 49;

function attachmentFor(charm: SavedDesign["charms"][number]["charm"]) {
  return charm.attachment ?? ATTACHMENT_POINTS[charm.id] ?? { x: 50, y: 30 };
}

function fittedCanvas(charms: SavedDesign["charms"]) {
  let left = 0;
  let top = 0;
  let right = 100;
  let bottom = 100;

  // Include the base and the corners of each charm after rotation about its attachment.
  for (const { charm, x, y, rotation } of charms) {
    const anchor = attachmentFor(charm);
    const radians = (rotation * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    for (const cornerX of [0, charmWidth]) {
      for (const cornerY of [0, charmWidth]) {
        const dx = cornerX - (anchor.x / 100) * charmWidth;
        const dy = cornerY - (anchor.y / 100) * charmWidth;
        const rotatedX = x / 6 + dx * cos - dy * sin;
        const rotatedY = y / 6 + dx * sin + dy * cos;
        left = Math.min(left, rotatedX);
        top = Math.min(top, rotatedY);
        right = Math.max(right, rotatedX);
        bottom = Math.max(bottom, rotatedY);
      }
    }
  }

  const scale = 100 / Math.max(right - left, bottom - top);
  return {
    width: `${100 * scale}%`,
    left: `${50 - ((left + right) / 2) * scale}%`,
    top: `${50 - ((top + bottom) / 2) * scale}%`,
  };
}

export function SavedDesignPreview({
  design,
  large = false,
  fit = false,
}: {
  design: SavedDesign;
  large?: boolean;
  fit?: boolean;
}) {
  const preview = (
    <div
      className={fit
        ? "absolute aspect-square"
        : `relative aspect-square w-full rounded-xl bg-white ${large ? "overflow-visible" : "overflow-hidden"}`}
      style={fit ? fittedCanvas(design.charms) : undefined}
      aria-hidden="true"
    >
      {design.product.image && (
        <Image
          src={design.product.image}
          alt=""
          fill
          unoptimized
          sizes={fit ? "240px" : large ? "(max-width: 767px) 60vw, 440px" : "96px"}
          className="object-contain"
        />
      )}
      {design.charms.map((item) => {
        const anchor = attachmentFor(item.charm);
        return (
          <div
            key={item.instanceId}
            className="absolute aspect-square"
            style={{
              width: fit ? `${charmWidth}%` : `var(--placed-charm-width, ${charmWidth}%)`,
              left: `${item.x / 6}%`,
              top: `${item.y / 6}%`,
              transform: `translate(-${anchor.x}%, -${anchor.y}%) rotate(${item.rotation}deg)`,
              transformOrigin: `${anchor.x}% ${anchor.y}%`,
            }}
          >
            <Image
              src={item.charm.image}
              alt=""
              fill
              unoptimized
              sizes={fit ? "120px" : large ? "220px" : "48px"}
              className="object-contain"
            />
          </div>
        );
      })}
    </div>
  );

  return fit ? <div className="relative aspect-square w-full">{preview}</div> : preview;
}
