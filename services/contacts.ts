import { createId, getSupabase } from "../lib/supabase";
import type { ContactInsert } from "../types/database";

/** Save a general contact message. */
export async function createContact(input: ContactInsert): Promise<{ id: string }> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");

  const id = createId();
  const { error } = await supabase.from("contacts").insert({
    id,
    name: input.name.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    subject: input.subject.trim(),
    message: input.message.trim(),
  });

  if (error) throw error;
  return { id };
}
