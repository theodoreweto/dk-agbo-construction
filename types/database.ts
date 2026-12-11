/* ==========================================================================
   Database types — mirror of supabase/schema.sql
   Regenerate manually if the schema changes, or use:
     npx supabase gen types typescript --project-id <id> > types/database.ts
   ========================================================================== */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type QuoteStatus = "new" | "contacted" | "quoted" | "won" | "lost" | "archived";
export type OrderStatus = "pending" | "confirmed" | "dispatched" | "delivered" | "cancelled";
export type ContactStatus = "new" | "read" | "replied" | "archived";
export type ProductCategory = "sand" | "blocks" | "aggregates" | "quarry";
export type ProjectCategory = "residential" | "commercial" | "roads" | "infrastructure";
export type ProjectStatus = "Completed" | "Ongoing";

export type QuoteRow = {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  phone: string;
  email: string | null;
  location: string;
  material: string;
  quantity: string;
  message: string | null;
  source: string | null;
  status: QuoteStatus;
  admin_notes: string | null;
};

export type OrderRow = {
  id: string;
  created_at: string;
  updated_at: string;
  customer_name: string;
  phone: string;
  email: string | null;
  delivery_location: string;
  product: string;
  quantity: string;
  notes: string | null;
  source: string | null;
  status: OrderStatus;
  admin_notes: string | null;
};

export type ContactRow = {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  phone: string;
  email: string | null;
  subject: string;
  message: string;
  status: ContactStatus;
  admin_notes: string | null;
};

export type ProductRow = {
  id: string;
  created_at: string;
  updated_at: string;
  slug: string;
  name: string;
  category: ProductCategory;
  tagline: string | null;
  description: string;
  image_url: string | null;
  best_for: string[];
  ordering_options: string[];
  unit_label: string;
  price_note: string;
  sort_order: number;
  is_active: boolean;
  featured: boolean;
};

export type ProjectRow = {
  id: string;
  created_at: string;
  updated_at: string;
  slug: string;
  title: string;
  category: ProjectCategory;
  location: string;
  materials: string | null;
  description: string | null;
  image_url: string | null;
  status: ProjectStatus;
  gallery: string[];
  sort_order: number;
  is_active: boolean;
};

export type TestimonialRow = {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  role: string | null;
  location: string | null;
  quote: string;
  rating: number;
  avatar_initials: string | null;
  sort_order: number;
  is_active: boolean;
};

/** Staff allowlist — only these accounts may use the admin dashboard. */
export type StaffRow = {
  user_id: string;
  email: string;
  role: "admin" | "editor";
  full_name: string | null;
  job_title: string | null;
  phone: string | null;
  avatar_url: string | null;
  bio: string | null;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
};

/** Contact details managed from the admin settings page. */
export type CompanySettingsRow = {
  id: string;
  company_name: string;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  updated_by: string | null;
  updated_at: string;
};

export type LoginEventType = "login" | "logout" | "failed_login";

/** Audit trail of staff sign-ins recorded by the admin dashboard. */
export type LoginEventRow = {
  id: string;
  user_id: string | null;
  email: string | null;
  event: LoginEventType;
  user_agent: string | null;
  created_at: string;
};

type InsertOf<T, Required extends keyof T, Optional extends keyof T = never> =
  Pick<T, Required> & Partial<Pick<T, Optional>>;

export type QuoteInsert = InsertOf<
  QuoteRow,
  "name" | "phone" | "location" | "material" | "quantity",
  "email" | "message" | "source" | "status"
>;

export type OrderInsert = InsertOf<
  OrderRow,
  "customer_name" | "phone" | "delivery_location" | "product" | "quantity",
  "email" | "notes" | "source" | "status"
>;

export type ContactInsert = InsertOf<
  ContactRow,
  "name" | "phone" | "subject" | "message",
  "email" | "status"
>;

export type ProductInsert = InsertOf<
  ProductRow,
  "slug" | "name" | "category" | "description",
  | "tagline"
  | "image_url"
  | "best_for"
  | "ordering_options"
  | "unit_label"
  | "price_note"
  | "sort_order"
  | "is_active"
  | "featured"
>;

export type ProjectInsert = InsertOf<
  ProjectRow,
  "slug" | "title" | "category" | "location",
  "materials" | "description" | "image_url" | "status" | "gallery" | "sort_order" | "is_active"
>;

export type TestimonialInsert = InsertOf<
  TestimonialRow,
  "name" | "quote",
  "role" | "location" | "rating" | "avatar_initials" | "sort_order" | "is_active"
>;

export interface Database {
  public: {
    Tables: {
      quotes: {
        Row: QuoteRow;
        Insert: QuoteInsert & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<QuoteRow>;
        Relationships: [];
      };
      orders: {
        Row: OrderRow;
        Insert: OrderInsert & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<OrderRow>;
        Relationships: [];
      };
      contacts: {
        Row: ContactRow;
        Insert: ContactInsert & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<ContactRow>;
        Relationships: [];
      };
      products: {
        Row: ProductRow;
        Insert: ProductInsert & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<ProductRow>;
        Relationships: [];
      };
      projects: {
        Row: ProjectRow;
        Insert: ProjectInsert & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<ProjectRow>;
        Relationships: [];
      };
      testimonials: {
        Row: TestimonialRow;
        Insert: TestimonialInsert & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<TestimonialRow>;
        Relationships: [];
      };
      staff: {
        Row: StaffRow;
        Insert: {
          user_id: string;
          email: string;
          role?: StaffRow["role"];
          full_name?: string | null;
          job_title?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          bio?: string | null;
          last_seen_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<StaffRow>;
        Relationships: [];
      };
      company_settings: {
        Row: CompanySettingsRow;
        Insert: {
          id?: string;
          company_name?: string;
          email?: string;
          phone?: string;
          whatsapp?: string;
          address?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: Partial<CompanySettingsRow>;
        Relationships: [];
      };
      admin_login_events: {
        Row: LoginEventRow;
        Insert: {
          id?: string;
          user_id?: string | null;
          email?: string | null;
          event: LoginEventType;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: Partial<LoginEventRow>;
        Relationships: [];
      };
    };
    Views: {};
    Functions: {};
    Enums: {
      quote_status: QuoteStatus;
      order_status: OrderStatus;
      contact_status: ContactStatus;
      product_category: ProductCategory;
      project_category: ProjectCategory;
      project_status: ProjectStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}

/* Convenience aliases used across the app. */
export type Quote = QuoteRow;
export type Order = OrderRow;
export type Contact = ContactRow;
export type Product = ProductRow;
export type Project = ProjectRow;
export type Testimonial = TestimonialRow;
export type Staff = StaffRow;
