/* ==========================================================================
   DK Agbo — Supabase bootstrap
   --------------------------------------------------------------------------
   Loaded after main.js on the public pages. Hydrates database-driven
   content (products, projects, testimonials, order form) and takes over
   form submissions for quotes, orders and contact messages.

   When no Supabase credentials are present everything stays exactly as the
   original static site: hard-coded content and the local demo form flow.
   ========================================================================== */
import { isSupabaseConfigured } from "../lib/supabase";
import { listProducts, listProjects, listTestimonials } from "../services";
import type { Product } from "../types/database";
import { handleBackendSubmit } from "./forms";
import { loadSiteSettings } from "./site-settings";
import {
  escapeHtml,
  galleryItem,
  productCard,
  projectCard,
  testimonialCard,
  updateCount,
} from "./render";

const configured = isSupabaseConfigured();

let productsPromise: Promise<Product[]> | null = null;
function loadProductsOnce(): Promise<Product[]> {
  if (!productsPromise) productsPromise = listProducts();
  return productsPromise;
}

/* Static slug → name fallback used when the order page is opened before
   Supabase returns data (or while the catalogue is temporarily empty). */
const SLUG_NAMES: Record<string, string> = {
  "sharp-sand": "Sharp sand",
  "filling-sand": "Filling sand",
  "washed-sand": "Washed sand",
  "river-sand": "River sand",
  "concrete-blocks": "Concrete blocks",
  chippings: "Chippings",
  gravel: "Gravel",
  "quarry-dust": "Quarry dust",
};

async function hydrateProducts(): Promise<void> {
  const grid = document.getElementById("productCatalog");
  if (!grid) return;

  const products = await loadProductsOnce();
  if (!products.length) return;

  grid.innerHTML = products.map(productCard).join("");
  updateCount("#productCount", products.length);

  /* Keep the category anchors used by the footer working
     (products.html#sand, #blocks, #aggregates). */
  for (const category of ["sand", "blocks", "aggregates", "quarry"]) {
    const first = grid.querySelector<HTMLElement>(`[data-category~="${category}"]`);
    if (first && !document.getElementById(category)) first.id = category;
  }
}

async function hydrateProjects(): Promise<void> {
  const grid = document.getElementById("projectGrid");
  const home = document.getElementById("homeGallery");
  if (!grid && !home) return;

  const projects = await listProjects();
  if (!projects.length) return;

  if (grid) {
    grid.innerHTML = projects.map(projectCard).join("");
    updateCount("#projectCount", projects.length);
  }
  if (home) {
    home.innerHTML = projects.slice(0, 6).map(galleryItem).join("");
  }

  window.DKSite?.refreshLightbox?.();
}

async function hydrateTestimonials(): Promise<void> {
  const track = document.getElementById("testimonialTrack");
  if (!track) return;

  const testimonials = await listTestimonials();
  if (!testimonials.length) return;

  track.innerHTML = testimonials.map(testimonialCard).join("");
}

async function hydrateOrderForm(): Promise<void> {
  const form = document.querySelector<HTMLFormElement>('form[data-db-form="order"]');
  const select = form?.querySelector<HTMLSelectElement>('select[name="product"]');
  if (!form || !select) return;

  const products = await loadProductsOnce().catch(() => [] as Product[]);
  if (products.length) {
    const placeholder = select.querySelector('option[value=""]');
    select.innerHTML = "";
    if (placeholder) select.appendChild(placeholder);
    else select.appendChild(new Option("Select product", ""));

    for (const product of products) {
      select.appendChild(new Option(product.name, product.name));
    }
  }

  const requested = new URLSearchParams(window.location.search).get("product");
  if (!requested) return;

  const wanted = requested.trim();
  const match =
    products.find((product) => product.slug === wanted) ||
    products.find((product) => product.name.toLowerCase() === wanted.toLowerCase());

  if (match) {
    select.value = match.name;
    return;
  }

  const fallback = SLUG_NAMES[wanted.toLowerCase()] || wanted;
  const existing = Array.from(select.options).find(
    (option) => option.value.toLowerCase() === fallback.toLowerCase(),
  );
  if (existing) select.value = existing.value;
}

async function hydrate(): Promise<void> {
  const tasks: Array<Promise<void>> = [
    loadSiteSettings().then(() => undefined),
  ];
  if (document.getElementById("productCatalog")) tasks.push(hydrateProducts());
  if (document.getElementById("projectGrid") || document.getElementById("homeGallery")) {
    tasks.push(hydrateProjects());
  }
  if (document.getElementById("testimonialTrack")) tasks.push(hydrateTestimonials());
  if (document.querySelector('form[data-db-form="order"]')) tasks.push(hydrateOrderForm());

  await Promise.all(
    tasks.map((task) =>
      task.catch((error: unknown) => {
        console.warn("[DK Agbo] Could not load database content:", error);
      }),
    ),
  );
}

window.DKBackend = {
  configured,
  submit(form: HTMLFormElement): boolean {
    if (!configured) return false;
    return handleBackendSubmit(form);
  },
};

function start(): void {
  if (!configured) {
    console.info(
      "[DK Agbo] Supabase is not configured — using static content and local form preview. See README.md.",
    );
    return;
  }
  void hydrate();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}

/* Re-exported for the future admin dashboard / console debugging. */
export { escapeHtml };
