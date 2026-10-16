"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { ASSET_KINDS, GOLD_FORMS, assets, type AssetKind, type GoldForm } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { KARATS, isCoin, parseDecimal } from "@/lib/asset-math";
import { ensureBackfill, getQuotes } from "@/lib/assets";
import { parseMoney } from "@/lib/format";

type Result = { ok?: boolean; error?: string; id?: number };

function parseAssetForm(formData: FormData): { error: string } | { values: typeof assets.$inferInsert } {
  const kind = String(formData.get("kind") ?? "") as AssetKind;
  if (!ASSET_KINDS.includes(kind)) return { error: "نوع دارایی نامعتبر است" };

  let goldForm: GoldForm | null = null;
  let karat: number | null = null;
  if (kind === "gold") {
    goldForm = String(formData.get("goldForm") ?? "") as GoldForm;
    if (!GOLD_FORMS.includes(goldForm)) return { error: "نوع طلا را انتخاب کنید" };
    if (!isCoin(goldForm)) {
      karat = Number(formData.get("karat") ?? 18);
      if (!(KARATS as readonly number[]).includes(karat)) return { error: "عیار نامعتبر است" };
    }
  }

  const quantity = parseDecimal(String(formData.get("quantity") ?? ""));
  if (!(quantity > 0)) return { error: "مقدار باید بیشتر از صفر باشد" };
  if (isCoin(goldForm) && !Number.isInteger(quantity)) return { error: "تعداد سکه باید عدد صحیح باشد" };

  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "عنوان الزامی است" };

  const purchasePrice = parseMoney(String(formData.get("purchasePrice") ?? "")) || null;
  const purchaseDateRaw = String(formData.get("purchaseDate") ?? "");
  const purchaseDate = /^\d{4}-\d{2}-\d{2}$/.test(purchaseDateRaw) ? purchaseDateRaw : null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  return { values: { kind, goldForm, karat, quantity, title, purchasePrice, purchaseDate, notes } };
}

export async function createAsset(formData: FormData): Promise<Result> {
  await requireAuth();
  const parsed = parseAssetForm(formData);
  if ("error" in parsed) return { error: parsed.error };
  const [row] = await db.insert(assets).values(parsed.values).returning({ id: assets.id });
  ensureBackfill();
  revalidatePath("/assets");
  return { ok: true, id: row.id };
}

export async function updateAsset(id: number, formData: FormData): Promise<Result> {
  await requireAuth();
  const parsed = parseAssetForm(formData);
  if ("error" in parsed) return { error: parsed.error };
  await db.update(assets).set(parsed.values).where(eq(assets.id, id));
  revalidatePath("/assets");
  return { ok: true, id };
}

export async function deleteAsset(id: number): Promise<Result> {
  await requireAuth();
  await db.delete(assets).where(eq(assets.id, id));
  revalidatePath("/assets");
  return { ok: true };
}

/** Bypass the 1-hour cache once (manual refresh button). */
export async function refreshQuotes(): Promise<Result & { errors?: string[] }> {
  await requireAuth();
  const state = await getQuotes({ force: true });
  revalidatePath("/assets");
  if (Object.keys(state.quotes).length === 0) return { error: "هیچ منبعی پاسخ نداد", errors: state.errors };
  return { ok: true, errors: state.errors };
}
