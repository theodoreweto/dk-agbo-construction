import { createId, getSupabase } from "../lib/supabase";
import type { OrderInsert } from "../types/database";

/** Save a simple order request. Payment and dispatch are confirmed later. */
export async function createOrder(input: OrderInsert): Promise<{ id: string }> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");

  const id = createId();
  const { error } = await supabase.from("orders").insert({
    id,
    customer_name: input.customer_name.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    delivery_location: input.delivery_location.trim(),
    product: input.product.trim(),
    quantity: input.quantity.trim(),
    notes: input.notes?.trim() || null,
    source: input.source || null,
  });

  if (error) throw error;
  return { id };
}
