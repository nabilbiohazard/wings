import { wpFetch } from "@/lib/wordpress";
import {
  homeCharmCollectionIds,
  type HomeCharmCollections,
  type HomeCollectionCharm,
} from "@/lib/home-charm-collections";

function isCharm(value: unknown): value is HomeCollectionCharm {
  if (!value || typeof value !== "object") return false;
  const { id, name, slug, image } = value as Partial<HomeCollectionCharm>;
  return (
    typeof id === "number" && Number.isSafeInteger(id) && id > 0 &&
    typeof name === "string" && Boolean(name.trim()) &&
    typeof slug === "string" && Boolean(slug.trim()) && !/[\\/]/.test(slug) &&
    typeof image === "string" &&
    (image === "" || (URL.canParse(image) && ["https:", "http:"].includes(new URL(image).protocol)))
  );
}

export async function GET() {
  const collections: HomeCharmCollections = {};
  try {
    const data = await wpFetch<{ collections?: Record<string, unknown> }>(
      "/wings-charm-collections/v1/collections",
      { signal: AbortSignal.timeout(5_000) },
    );
    for (const id of homeCharmCollectionIds) {
      const charms = data?.collections?.[id];
      if (Array.isArray(charms)) {
        collections[id] = charms.filter(isCharm).slice(0, 10).map(({ id, name, slug, image }) => ({ id, name, slug, image }));
      }
    }
  } catch {
    // The homepage can still show its original artwork before the plugin is installed.
  }
  return Response.json({ collections });
}
