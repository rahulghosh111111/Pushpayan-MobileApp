// Products this phone looked at recently (newest first), for the
// "Recently viewed" row on product pages.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CactusDetail, CactusListItem } from './types';

const KEY = 'recently-viewed';
const MAX = 12;

export async function readRecent(): Promise<CactusListItem[]> {
  try {
    const list = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Remember this product; returns the list as it was before (newest first). */
export async function rememberViewed(p: CactusDetail): Promise<CactusListItem[]> {
  const before = await readRecent();
  const item: CactusListItem = {
    id: p.id, name: p.name, description: p.description, categoryName: p.categoryName, categoryId: p.categoryId,
    basePrice: Number(p.basePrice), hasAuction: !!p.auction, inStock: p.inStock !== false,
    thumbnailUrl: p.media.find(m => m.type === 'Image')?.url ?? null,
    rating: p.rating, ratingCount: p.ratingCount,
  };
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify([item, ...before.filter(x => x.id !== p.id)].slice(0, MAX)));
  } catch { /* storage full: just don't remember */ }
  return before;
}
