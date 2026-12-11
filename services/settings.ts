/* ==========================================================================
   Company contact settings
   --------------------------------------------------------------------------
   A single row in public.company_settings holds the phone, WhatsApp number,
   email and address shown on the public website. Anonymous visitors can read
   it; only staff can update it (enforced by RLS in supabase/admin.sql).
   ========================================================================== */
import { getSupabase } from "../lib/supabase";
import type { CompanySettingsRow } from "../types/database";

export const DEFAULT_COMPANY_SETTINGS: CompanySettingsRow = {
  id: "main",
  company_name: "DK Agbo Construction Ltd",
  email: "jagbo4828@gmail.com",
  phone: "+233 55 323 0369",
  whatsapp: "233553230369",
  address: "P.O Box HP 101, Ho",
  updated_by: null,
  updated_at: "",
};

/** Load settings, throwing when the table has not been created yet. */
export async function fetchCompanySettings(): Promise<CompanySettingsRow> {
  const supabase = getSupabase();
  if (!supabase) return DEFAULT_COMPANY_SETTINGS;

  const { data, error } = await supabase
    .from("company_settings")
    .select("*")
    .eq("id", "main")
    .maybeSingle();
  if (error) throw error;
  return data ?? DEFAULT_COMPANY_SETTINGS;
}

/** Public-site helper: falls back to the built-in details if anything fails. */
export async function getCompanySettingsSafe(): Promise<CompanySettingsRow> {
  try {
    return await fetchCompanySettings();
  } catch {
    return DEFAULT_COMPANY_SETTINGS;
  }
}

export async function saveCompanySettings(
  patch: Pick<CompanySettingsRow, "company_name" | "email" | "phone" | "whatsapp" | "address" | "updated_by">,
): Promise<CompanySettingsRow> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");

  const { data, error } = await supabase
    .from("company_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", "main")
    .select("*")
    .single();
  if (error) throw error;
  return data;
}
