/* ==========================================================================
   Reusable Supabase client
   --------------------------------------------------------------------------
   The public site runs as a static build. Configuration is injected by
   `js/config.js` (generated from .env by `npm run build`) so the same bundle
   works on any host.

   The Supabase anon/publishable key is safe to expose in the browser: access
   is controlled by Row Level Security in supabase/schema.sql.
   ========================================================================== */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../types/database";

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

declare global {
  interface Window {
    DK_SUPABASE?: Partial<SupabaseRuntimeConfig>;
    DKBackend?: {
      configured: boolean;
      submit: (form: HTMLFormElement) => boolean;
    };
    DKSite?: {
      validateForm?: (form: HTMLFormElement) => boolean;
      showStatus?: (form: HTMLFormElement, message: string, isError?: boolean) => void;
      buildMessage?: (form: HTMLFormElement) => string;
      refreshLightbox?: () => void;
      reduceMotion?: boolean;
    };
  }
}

let cachedClient: SupabaseClient<Database> | null = null;

export function getSupabaseConfig(): SupabaseRuntimeConfig {
  const raw = (typeof window !== "undefined" && window.DK_SUPABASE) || {};
  return {
    url: String(raw.url || "").trim().replace(/\/+$/, ""),
    anonKey: String(raw.anonKey || "").trim(),
  };
}

/** True when both values look usable. We deliberately do not hard-code a project. */
export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseConfig();
  const urlLooksReal = /^https?:\/\/[^/\s]+/i.test(url) && !/your-project|example\.com/i.test(url);
  const keyLooksReal = anonKey.length > 20 && !/your[_-]?(anon|publishable)/i.test(anonKey);
  return urlLooksReal && keyLooksReal;
}

/** Returns a singleton client, or null when the site is in demo/static mode. */
export function getSupabase(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedClient) return cachedClient;

  const { url, anonKey } = getSupabaseConfig();
  cachedClient = createClient<Database>(url, anonKey, {
    // Public pages never have a session; the admin dashboard relies on this
    // to stay signed in across reloads. RLS still governs every query.
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    global: { headers: { "x-application-name": "dk-agbo-website" } },
  });
  return cachedClient;
}

/**
 * Generate a UUID for a new submission.
 * The public site creates the id in the browser so forms never need SELECT
 * permission on the submissions tables just to read back an inserted row.
 */
export function createId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();

  const bytes = new Uint8Array(16);
  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/* --------------------------------------------------------------------------
   Storage buckets (created by supabase/schema.sql)
   -------------------------------------------------------------------------- */
export const STORAGE_BUCKETS = {
  products: "product-images",
  projects: "project-images",
  gallery: "gallery-images",
  avatars: "staff-avatars",
} as const;

export type StorageBucket = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

/**
 * Resolve an image reference to something <img src> can use.
 * Absolute URLs are returned untouched; storage paths are converted to the
 * bucket's public URL; root-relative paths (images/…) pass through.
 */
export function resolveImageUrl(
  value: string | null | undefined,
  bucket: StorageBucket = STORAGE_BUCKETS.products,
): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith("data:") || raw.startsWith("images/")) return raw;

  const supabase = getSupabase();
  if (!supabase) return raw;

  const { data } = supabase.storage.from(bucket).getPublicUrl(raw.replace(/^\/+/, ""));
  return data.publicUrl;
}
