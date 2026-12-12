-- ============================================================================
-- Add Clay and Laterite to the live products table
-- ----------------------------------------------------------------------------
-- Safe to run more than once: existing slugs are left untouched.
-- Run in the Supabase SQL editor for the production project.
-- ============================================================================
insert into public.products
  (slug, name, category, tagline, description, image_url, best_for, ordering_options, unit_label, price_note, sort_order)
values
  (
    'clay', 'Clay', 'aggregates', 'Brick & fill',
    'Natural clay for brick making, block production, fill and landscaping. Sourced from approved sites and delivered in bulk by tipper.',
    'images/product-filling-sand.jpg',
    array['Brick making','Block production','Fill & levelling'],
    array['20-yard trips','30-tonne loads','Bulk site runs'],
    'Per trip', 'Price on request', 90
  ),
  (
    'laterite', 'Laterite', 'aggregates', 'Road base',
    'Red laterite gravel for road base, driveways, filling and compacted sub-base. Supplied in tipper loads with site delivery across Ghana.',
    'images/quarry-2.jpg',
    array['Road base','Driveways','Sub-base fill'],
    array['30-tonne loads','Bulk site runs','Delivery or collect'],
    'Per load', 'Price on request', 100
  )
on conflict (slug) do nothing;
