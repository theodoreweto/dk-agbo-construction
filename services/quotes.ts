import { createId, getSupabase } from "../lib/supabase";
import type { QuoteInsert } from "../types/database";

/** Save a quote request. Throws on network / RLS / validation errors. */
export async function createQuote(input: QuoteInsert): Promise<{ id: string }> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");

  const id = createId();
  const { error } = await supabase.from("quotes").insert({
    id,
    name: input.name.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    location: input.location.trim(),
    material: input.material.trim(),
    quantity: input.quantity.trim(),
    message: input.message?.trim() || null,
    source: input.source || null,
  });

  if (error) throw error;
  return { id };
}
