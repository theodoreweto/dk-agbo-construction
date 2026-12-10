import { getSupabase } from "../lib/supabase";
import type { Testimonial } from "../types/database";

/** Active testimonials for the homepage slider. Returns [] in demo mode. */
export async function listTestimonials(): Promise<Testimonial[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("testimonials")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return data ?? [];
}
