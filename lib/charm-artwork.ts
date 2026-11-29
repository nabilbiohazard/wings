export type CharmArtwork = {
  image: string;
  attachment: { x: number; y: number };
};

export function parseCharmArtwork(value: unknown): CharmArtwork | undefined {
  if (!value || typeof value !== "object") return;
  const { image, attachment } = value as Partial<CharmArtwork>;
  if (typeof image !== "string" || !attachment) return;
  if (
    [attachment.x, attachment.y].some(
      (axis) => !Number.isFinite(axis) || axis < 0 || axis > 100,
    )
  )
    return;
  try {
    if (!["http:", "https:"].includes(new URL(image).protocol)) return;
  } catch {
    return;
  }
  return { image, attachment };
}
