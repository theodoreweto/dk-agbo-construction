import { getSupabase, STORAGE_BUCKETS, type StorageBucket } from "../lib/supabase";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export interface UploadResult {
  path: string;
  publicUrl: string;
}

/**
 * Upload a product/project/gallery image (ready for the future admin dashboard).
 * Files are validated before they leave the browser.
 */
export async function uploadPublicImage(
  bucket: StorageBucket,
  file: File,
  folder = "",
): Promise<UploadResult> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  if (!ALLOWED.includes(file.type)) throw new Error("Please choose a JPG, PNG, WebP or AVIF image.");
  if (file.size > MAX_BYTES) throw new Error("Images must be 5 MB or smaller.");

  const safeName = file.name
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/-+/g, "-");
  const path = [folder.replace(/^\/+|\/+$/g, ""), `${Date.now()}-${safeName}`]
    .filter(Boolean)
    .join("/");

  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: "31536000",
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { path, publicUrl: data.publicUrl };
}

export async function removePublicImage(bucket: StorageBucket, path: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("SUPABASE_NOT_CONFIGURED");
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) throw error;
}

export { STORAGE_BUCKETS };
