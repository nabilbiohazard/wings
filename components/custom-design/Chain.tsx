"use client";

import { useDroppable } from "@dnd-kit/core";
import Image from "next/image";
import { useState, type CSSProperties, type RefObject } from "react";
import { PlacedCharmItem } from "./Placedcharmitem";
import type { CharmData } from "./Charm";
import type { DesignProduct } from "@/lib/design-products";
import { designRules } from "@/lib/design-rules";

import { placementSlots, nearestSlot } from "@/lib/charm-layout";

export interface PlacedCharm {
  instanceId: string;
  charm: CharmData;
  x: number;
  y: number;
  rotation: number;
}

// Follow the main cord in the bracelet artwork, in a 600x600 viewBox.
export const CHAIN_CENTER_X = 289;
export const CHAIN_CENTER_Y = 305;
const RADIUS_X = 227;
const RADIUS_Y = 211;

// Editable blocked arc, in degrees clockwise from the top:
// 0 = top, 90 = right, 180 = bottom, 270 = left.
// Example: block from 330 degrees (upper left) to 30 (upper right).
export const BLOCKED_ARC_START_DEG = 310;
export const BLOCKED_ARC_END_DEG = 50;

export function isNecklace(product: DesignProduct): boolean {
  return designRules(product).kind === "necklace";
}

// Trace the complete unadorned necklace in the normalized 600px product image.
export const NECKLACE_PATH_D =
  "M 300 24 C 132 24 85 153 85 284 C 85 433 159 578 300 578 C 441 578 515 433 515 284 C 515 153 468 24 300 24 Z";

export function isCharmPositionBlocked(
  x: number,
  y: number,
  product?: DesignProduct,
): boolean {
  if (product && placementSlots(product)) return false;
  if (product && designRules(product).single) return false;
  if (product && isNecklace(product)) return false;
  const normalize = (angle: number) => ((angle % 360) + 360) % 360;
  const angle = normalize(
    (Math.atan2(
      (x - CHAIN_CENTER_X) / RADIUS_X,
      -(y - CHAIN_CENTER_Y) / RADIUS_Y,
    ) *
      180) /
      Math.PI,
  );
  const start = normalize(BLOCKED_ARC_START_DEG);
  const end = normalize(BLOCKED_ARC_END_DEG);
  // Equal endpoints disable the blocked arc.
  if (start === end) return false;
  return start < end
    ? angle >= start && angle <= end
    : angle >= start || angle <= end;
}

export const CHAIN_PATH_D = `M ${CHAIN_CENTER_X} ${CHAIN_CENTER_Y - RADIUS_Y} A ${RADIUS_X} ${RADIUS_Y} 0 1 1 ${
  CHAIN_CENTER_X - 0.01
} ${CHAIN_CENTER_Y - RADIUS_Y} Z`;

export function getCharmRotation(
  x: number,
  y: number,
  product?: DesignProduct,
): number {
  if (product && placementSlots(product))
    return (
      nearestSlot(placementSlots(product)!, { x, y }).rotation ??
      (Math.atan2(y - 300, x - 300) * 180) / Math.PI - 90
    );
  if (product && designRules(product).single) return 0;
  if (product && isNecklace(product)) {
    const outwardAngle = Math.atan2(
      (y - 300) / (278 * 278),
      (x - 300) / (215 * 215),
    );
    return (outwardAngle * 180) / Math.PI - 90;
  }
  const outwardAngle = Math.atan2(
    (y - CHAIN_CENTER_Y) / (RADIUS_Y * RADIUS_Y),
    (x - CHAIN_CENTER_X) / (RADIUS_X * RADIUS_X),
  );
  return (outwardAngle * 180) / Math.PI - 90;
}

const VIEWBOX_WIDTH = 600;
const VIEWBOX_HEIGHT = 600;
export const DESIGN_ZOOM = 1.25;

interface ChainProps {
  product: DesignProduct;
  placedCharms: PlacedCharm[];
  onRemove: (instanceId: string) => void;
  onMove: (instanceId: string) => void;
  onCancelPlacement: () => void;
  onCanvasTap: (clientX: number, clientY: number) => void;
  placementHint?: string;
  pathRef: RefObject<SVGPathElement | null>;
}

export function Chain({
  product,
  placedCharms,
  onRemove,
  onMove,
  onCancelPlacement,
  onCanvasTap,
  placementHint,
  pathRef,
}: ChainProps) {
  const { setNodeRef, isOver } = useDroppable({ id: "chain-drop-zone" });
  const [selectedCharmId, setSelectedCharmId] = useState<string | null>(null);
  const slots = placementSlots(product);
  const scale = product.image ? DESIGN_ZOOM : 1;
  const canvasPosition = (position: number, extent: number) =>
    `${50 + ((position / extent) * 100 - 50) * scale}%`;

  return (
    <div
      id="chain-container"
      style={{ "--design-zoom": DESIGN_ZOOM } as CSSProperties}
      onClickCapture={(event) => {
        if (
          !placementHint ||
          (event.target as HTMLElement).closest("[data-charm-actions]")
        )
          return;
        if (
          window.matchMedia("(max-width: 1023px)").matches &&
          (event.target as HTMLElement).closest("[data-placed-charm]")
        )
          return;
        event.stopPropagation();
        setSelectedCharmId(null);
        onCanvasTap(event.clientX, event.clientY);
      }}
      onClick={(event) => {
        setSelectedCharmId(null);
        onCanvasTap(event.clientX, event.clientY);
      }}
      className={`relative mx-auto aspect-square w-full max-w-md touch-manipulation rounded-2xl bg-white transition-shadow ${
        isOver || placementHint ? "ring-2 ring-inset ring-[#dbc48f]" : ""
      }`}
    >
      {placementHint && (
        <div className="pointer-events-none absolute inset-x-2 top-2 z-20 rounded-xl bg-white/90 px-3 py-2 text-center text-xs font-medium text-amber-900 shadow-sm backdrop-blur-sm md:hidden">
          {placementHint}
        </div>
      )}
      <div
        ref={setNodeRef}
        className="absolute inset-0"
        style={{ transform: `scale(${scale})` }}
      >
        {product.image ? (
          <Image
            key={product.id}
            src={product.image}
            alt={product.name}
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 448px"
            className="pointer-events-none select-none object-contain"
            draggable={false}
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center p-8 text-center text-sm text-[#806d75]">
            تصویر این محصول هنوز ثبت نشده است.
          </div>
        )}
        <svg
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            ref={pathRef}
            d={
              slots
                ? "M " + slots.map((slot) => `${slot.x} ${slot.y}`).join(" L ")
                : isNecklace(product)
                  ? NECKLACE_PATH_D
                  : CHAIN_PATH_D
            }
            fill="none"
            stroke="none"
          />
        </svg>
      </div>

      {placedCharms.map((pc) => {
        return (
          <PlacedCharmItem
            fixed={!slots && designRules(product).single}
            key={pc.instanceId}
            instanceId={pc.instanceId}
            charm={pc.charm}
            x={canvasPosition(pc.x, VIEWBOX_WIDTH)}
            y={canvasPosition(pc.y, VIEWBOX_HEIGHT)}
            rotation={pc.rotation}
            selected={selectedCharmId === pc.instanceId}
            onSelect={(instanceId) => {
              setSelectedCharmId(instanceId);
              onCancelPlacement();
            }}
            onRemove={onRemove}
            onMove={onMove}
          />
        );
      })}
    </div>
  );
}
