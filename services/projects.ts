import { getSupabase } from "../lib/supabase";
import type { Project } from "../types/database";

/** Active projects ordered for the gallery. Returns [] in demo mode. */
export async function listProjects(): Promise<Project[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("title", { ascending: true });

  if (error) throw error;
  return data ?? [];
}
