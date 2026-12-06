// Поиск продуктов: база плана, свои продукты и открытая база штрихкодов Open Food Facts
import { PRODUCTS, Product } from "./data";

export type Food = { key: string; name: string; kcal: number; p: number; f: number; c: number; unit: string; pieceGrams?: number | null; tags: string[]; source: "plan" | "custom" | "off"; brand?: string };

export function planFoods(): Food[] {
  return Object.values(PRODUCTS).map((p: Product) => ({ key: p.key, name: p.name, kcal: p.kcal, p: p.p, f: p.f, c: p.c, unit: p.unit, pieceGrams: p.pieceGrams, tags: p.tags, source: "plan" as const }));
}

export function searchLocal(q: string, custom: Food[]): Food[] {
  const s = q.trim().toLowerCase();
  const all = [...custom, ...planFoods()];
  if (!s) return all.slice(0, 30);
  return all.filter((f) => f.name.toLowerCase().includes(s)).slice(0, 30);
}

function fromOff(p: any): Food | null {
  const n = p.nutriments || {};
  const kcal = n["energy-kcal_100g"] ?? (n["energy_100g"] ? n["energy_100g"] / 4.184 : undefined);
  if (kcal === undefined || !p.product_name) return null;
  const tags: string[] = [];
  const cat = String(p.categories_tags || "").toLowerCase();
  if (cat.includes("dair") || cat.includes("milk") || cat.includes("cheese") || cat.includes("yogurt")) tags.push("dairy");
  if ((n.fat_100g ?? 0) >= 8) tags.push("fatty");
  return {
    key: "off:" + (p.code || p._id), name: p.product_name, brand: p.brands, kcal: Math.round(kcal),
    p: +(n.proteins_100g ?? 0), f: +(n.fat_100g ?? 0), c: +(n.carbohydrates_100g ?? 0), unit: "г", tags, source: "off",
  };
}

const FIELDS = "code,product_name,brands,nutriments,categories_tags";

export async function searchOff(q: string): Promise<Food[]> {
  if (q.trim().length < 3) return [];
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=${FIELDS}&lc=ru&cc=ru`;
  const r = await fetch(url);
  if (!r.ok) return [];
  const j = await r.json();
  return (j.products || []).map(fromOff).filter(Boolean) as Food[];
}

export async function byBarcode(code: string): Promise<Food | null> {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  if (!r.ok) return null;
  const j = await r.json();
  if (j.status !== 1 || !j.product) return null;
  return fromOff({ ...j.product, code });
}

export function foodMacros(f: Food, amount: number) {
  const g = f.pieceGrams ? amount * f.pieceGrams : amount;
  const k = g / 100;
  return { kcal: f.kcal * k, p: f.p * k, f: f.f * k, c: f.c * k };
}
