export const homeCharmCollectionIds = ["sea", "garden", "love", "night", "fruit"] as const;

export type HomeCharmCollectionId = (typeof homeCharmCollectionIds)[number];

export type HomeCollectionCharm = {
  id: number;
  name: string;
  slug: string;
  image: string;
};

export type HomeCharmCollections = Partial<Record<HomeCharmCollectionId, HomeCollectionCharm[]>>;
