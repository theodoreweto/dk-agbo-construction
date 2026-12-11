/* ==========================================================================
   Admin service — authentication, enquiries inbox and catalogue editing.
   Every call relies on Row Level Security; only staff accounts can read or
   change data. The browser never holds a service-role key.
   ========================================================================== */
import { getSupabase } from "../lib/supabase";
import type {
  Contact,
  ContactStatus,
  Order,
  OrderStatus,
  Product,
  ProductInsert,
  Project,
  ProjectInsert,
  Quote,
  QuoteStatus,
  Testimonial,
  TestimonialInsert,
} from "../types/database";

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured. Add credentials to js/config.js.");
  return supabase;
}

/* -------------------------------------------------------------------------- */
/* Authentication                                                             */
/* -------------------------------------------------------------------------- */
export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await client().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function hasSession(): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

export interface StaffMember {
  email: string;
  role: string;
}

export interface StaffCheck {
  staff: StaffMember | null;
  /** True when supabase/admin.sql has not been run yet. */
  missingTable: boolean;
}

/** Load the signed-in user's allowlist row. RLS returns nothing for non-staff. */
export async function currentStaff(): Promise<StaffCheck> {
  const { data, error } = await client().from("staff").select("email, role").maybeSingle();
  if (error) {
    const missing = /does not exist|schema cache|relation/i.test(error.message);
    return { staff: null, missingTable: missing };
  }
  return { staff: data ?? null, missingTable: false };
}

/* -------------------------------------------------------------------------- */
/* Enquiries                                                                  */
/* -------------------------------------------------------------------------- */
const LIMIT = 500;

export async function listQuotes(): Promise<Quote[]> {
  const { data, error } = await client()
    .from("quotes")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) throw error;
  return data ?? [];
}

export async function listOrders(): Promise<Order[]> {
  const { data, error } = await client()
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) throw error;
  return data ?? [];
}

export async function listContacts(): Promise<Contact[]> {
  const { data, error } = await client()
    .from("contacts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) throw error;
  return data ?? [];
}

export async function updateQuote(
  id: string,
  patch: { status: QuoteStatus; admin_notes: string | null },
): Promise<Quote> {
  const { data, error } = await client().from("quotes").update(patch).eq("id", id).select("*").single();
  if (error) throw error;
  return data;
}

export async function updateOrder(
  id: string,
  patch: { status: OrderStatus; admin_notes: string | null },
): Promise<Order> {
  const { data, error } = await client().from("orders").update(patch).eq("id", id).select("*").single();
  if (error) throw error;
  return data;
}

export async function updateContact(
  id: string,
  patch: { status: ContactStatus; admin_notes: string | null },
): Promise<Contact> {
  const { data, error } = await client().from("contacts").update(patch).eq("id", id).select("*").single();
  if (error) throw error;
  return data;
}

export async function deleteQuote(id: string): Promise<void> {
  const { error } = await client().from("quotes").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteOrder(id: string): Promise<void> {
  const { error } = await client().from("orders").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteContact(id: string): Promise<void> {
  const { error } = await client().from("contacts").delete().eq("id", id);
  if (error) throw error;
}

/* -------------------------------------------------------------------------- */
/* Catalogue                                                                  */
/* -------------------------------------------------------------------------- */
export async function listAllProducts(): Promise<Product[]> {
  const { data, error } = await client()
    .from("products")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function listAllProjects(): Promise<Project[]> {
  const { data, error } = await client()
    .from("projects")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("title", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function listAllTestimonials(): Promise<Testimonial[]> {
  const { data, error } = await client()
    .from("testimonials")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function saveProduct(input: ProductInsert & { id?: string }): Promise<Product> {
  const { data, error } = await client().from("products").upsert(input).select("*").single();
  if (error) throw error;
  return data;
}

export async function saveProject(input: ProjectInsert & { id?: string }): Promise<Project> {
  const { data, error } = await client().from("projects").upsert(input).select("*").single();
  if (error) throw error;
  return data;
}

export async function saveTestimonial(
  input: TestimonialInsert & { id?: string },
): Promise<Testimonial> {
  const { data, error } = await client().from("testimonials").upsert(input).select("*").single();
  if (error) throw error;
  return data;
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await client().from("products").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteProject(id: string): Promise<void> {
  const { error } = await client().from("projects").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteTestimonial(id: string): Promise<void> {
  const { error } = await client().from("testimonials").delete().eq("id", id);
  if (error) throw error;
}
