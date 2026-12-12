/* ==========================================================================
   DOM rendering for database-driven content
   ========================================================================== */
import { resolveImageUrl, STORAGE_BUCKETS } from "../lib/supabase";
import type { Product, Project, Testimonial } from "../types/database";

const PRODUCT_CATEGORY_LABELS: Record<string, string> = {
  sand: "Sand",
  blocks: "Blocks",
  aggregates: "Aggregates",
  quarry: "Quarry materials",
};

const PROJECT_CATEGORY_LABELS: Record<string, string> = {
  residential: "Residential",
  commercial: "Commercial",
  roads: "Roads",
  infrastructure: "Infrastructure",
};

export function escapeHtml(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stars(rating: number): string {
  const count = Math.max(1, Math.min(5, Math.round(rating || 5)));
  return Array.from(
    { length: count },
    () => '<svg class="icon" aria-hidden="true"><use href="#i-star"></use></svg>',
  ).join("");
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function listItems(items: string[] | null | undefined): string {
  return (items || []).filter(Boolean).map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

/* -------------------------------------------------------------------------- */
/* Products                                                                   */
/* -------------------------------------------------------------------------- */
export function productCard(product: Product): string {
  const image = resolveImageUrl(product.image_url, STORAGE_BUCKETS.products) || "images/site-2.jpeg";
  const category = PRODUCT_CATEGORY_LABELS[product.category] || product.category;
  const quoteHref = `quote.html?material=${encodeURIComponent(product.name)}`;
  const orderHref = `order.html?product=${encodeURIComponent(product.slug)}`;

  return `
    <article class="catalog-card" id="${escapeHtml(product.slug)}" data-category="${escapeHtml(product.category)}">
      <div class="catalog-card__media">
        <img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)} — DK Agbo Construction Ltd" width="1100" height="730" loading="lazy">
      </div>
      <div class="catalog-card__body">
        <div class="catalog-card__top">
          <span>${escapeHtml(category)}</span>
          ${product.tagline ? `<span class="product-card__chip">${escapeHtml(product.tagline)}</span>` : ""}
        </div>
        <h3>${escapeHtml(product.name)}</h3>
        <p>${escapeHtml(product.description)}</p>
        <div class="catalog-card__cols">
          <div><h5>Best for</h5><ul>${listItems(product.best_for)}</ul></div>
          <div><h5>Ordering</h5><ul>${listItems(product.ordering_options)}</ul></div>
        </div>
        <div class="catalog-card__foot">
          <div class="catalog-card__price">${escapeHtml(product.unit_label)}<small>${escapeHtml(product.price_note)}</small></div>
          <div class="catalog-card__actions">
            <a class="btn btn--primary btn--sm" href="${escapeHtml(quoteHref)}">Get a quote <svg class="icon" aria-hidden="true"><use href="#i-arrow-right"></use></svg></a>
            <a class="btn btn--outline-dark btn--sm" href="${escapeHtml(orderHref)}">Order</a>
          </div>
        </div>
      </div>
    </article>`;
}

/* -------------------------------------------------------------------------- */
/* Projects                                                                   */
/* -------------------------------------------------------------------------- */
export function projectCard(project: Project): string {
  const image = resolveImageUrl(project.image_url, STORAGE_BUCKETS.projects) || "images/site.jpg";
  const category = PROJECT_CATEGORY_LABELS[project.category] || project.category;
  const ongoing = project.status === "Ongoing";
  const meta = [project.location, project.materials].filter(Boolean).join(" · ");

  return `
    <button class="project-card" type="button" data-lightbox data-gallery="projects"
      data-category="${escapeHtml(project.category)}"
      data-full="${escapeHtml(image)}"
      data-caption="${escapeHtml(project.description || `${project.title} — ${meta}`)}">
      <span class="project-card__media">
        <img src="${escapeHtml(image)}" alt="${escapeHtml(project.title)} — construction project in Ghana" width="1200" height="900" loading="lazy">
        <span class="project-card__status${ongoing ? " project-card__status--ongoing" : ""}">${escapeHtml(project.status)}</span>
      </span>
      <span class="project-card__body">
        <span class="project-card__cat">${escapeHtml(category)}</span>
        <span class="project-card__title">${escapeHtml(project.title)}</span>
        <span class="project-card__meta"><svg class="icon" aria-hidden="true"><use href="#i-pin"></use></svg> ${escapeHtml(meta)}</span>
      </span>
    </button>`;
}

export function galleryItem(project: Project): string {
  const image = resolveImageUrl(project.image_url, STORAGE_BUCKETS.projects) || "images/site.jpg";
  const category = PROJECT_CATEGORY_LABELS[project.category] || project.category;

  return `
    <button class="gallery-item" type="button" data-lightbox data-gallery="home"
      data-full="${escapeHtml(image)}"
      data-caption="${escapeHtml(project.description || `${project.title} — ${project.location}`)}">
      <img src="${escapeHtml(image)}" alt="${escapeHtml(project.title)} — construction project in Ghana" loading="lazy" width="1400" height="933">
      <span class="gallery-item__overlay">
        <span class="gallery-item__cat">${escapeHtml(category)}</span>
        <span class="gallery-item__title">${escapeHtml(project.title)}</span>
      </span>
      <span class="gallery-item__zoom"><svg class="icon" aria-hidden="true"><use href="#i-search"></use></svg></span>
    </button>`;
}

/* -------------------------------------------------------------------------- */
/* Testimonials                                                               */
/* -------------------------------------------------------------------------- */
export function testimonialCard(testimonial: Testimonial): string {
  const author = [testimonial.role, testimonial.location].filter(Boolean).join(" · ");
  const avatar = testimonial.avatar_initials || initials(testimonial.name);

  return `
    <article class="testimonial-card">
      <div class="testimonial-card__stars" aria-label="${escapeHtml(String(testimonial.rating))} out of 5 stars">
        ${stars(testimonial.rating)}
      </div>
      <blockquote class="testimonial-card__quote">${escapeHtml(testimonial.quote)}</blockquote>
      <div class="testimonial-card__author">
        <span class="testimonial-card__avatar">${escapeHtml(avatar)}</span>
        <div><strong>${escapeHtml(testimonial.name)}</strong><span>${escapeHtml(author)}</span></div>
      </div>
    </article>`;
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */
export function updateCount(selector: string, value: number): void {
  const el = document.querySelector(selector);
  const strong = el ? el.querySelector("strong") : null;
  if (strong) strong.textContent = String(value);
}
