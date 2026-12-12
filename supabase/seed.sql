-- ============================================================================
-- DK Agbo Construction Ltd — seed data
-- ----------------------------------------------------------------------------
-- Run AFTER supabase/schema.sql.
-- Idempotent: existing rows are left untouched (`on conflict do nothing`), so
-- re-running will not overwrite edits made later in the admin dashboard.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PRODUCTS (10)
-- ----------------------------------------------------------------------------
insert into public.products
  (slug, name, category, tagline, description, image_url, best_for, ordering_options, unit_label, price_note, sort_order)
values
  (
    'sharp-sand', 'Sharp sand', 'sand', 'Concrete grade',
    'Coarse, angular grains for structural concrete, floor screeds and blockwork mortar. Screened and stockpiled at our yard.',
    'images/product-sharp-sand.jpg',
    array['Concrete mixes','Floor screeds','Blockwork mortar'],
    array['20-yard trips','30-tonne loads','Bulk site runs'],
    'Per trip', 'Price on request', 10
  ),
  (
    'filling-sand', 'Filling sand', 'sand', 'Bulk fill',
    'Bulk material for land filling, levelling and backfill. Ideal for site preparation and raising low-lying plots.',
    'images/product-filling-sand.jpg',
    array['Land filling','Backfill','Site levelling'],
    array['20-yard trips','Multi-trip discounts','Large site volumes'],
    'Per trip', 'Price on request', 20
  ),
  (
    'washed-sand', 'Washed sand', 'sand', 'Low silt',
    'Washed to remove silt and clay, giving predictable strength in fine concrete, precast work and quality finishes.',
    'images/product-washed-sand.jpg',
    array['Ready-mix','Fine concrete','Precast units'],
    array['20-yard trips','30-tonne loads','Project scheduling'],
    'Per trip', 'Price on request', 30
  ),
  (
    'river-sand', 'River sand', 'sand', 'Plastering',
    'Fine, smooth sand suited to plastering and rendering. Screened before dispatch to remove roots and debris.',
    'images/product-river-sand.jpg',
    array['Plastering','Rendering','Fine mortar'],
    array['20-yard trips','Small loads available','Bulk on request'],
    'Per trip', 'Price on request', 40
  ),
  (
    'concrete-blocks', 'Concrete blocks', 'blocks', 'Yard direct',
    '4", 5" and 6" blocks moulded at our own yard and cured properly before dispatch. Load-bearing and partition options.',
    'images/product-blocks.jpg',
    array['External walls','Partition walls','Boundary walls'],
    array['Per block','Per trip','Phased supply'],
    'Per block', 'Price on request', 50
  ),
  (
    'chippings', 'Chippings', 'aggregates', 'Quarry direct',
    'Crushed stone in 3/8", 3/4" and 1" grades for concrete, surfacing, drainage and landscaping works.',
    'images/product-chippings.jpg',
    array['Concrete','Surface dressing','Drainage'],
    array['30-tonne loads','5+ load rates','Ex-quarry collection'],
    'Per load', 'Price on request', 60
  ),
  (
    'gravel', 'Gravel', 'aggregates', 'All grades',
    'All-in gravel for concrete, pipe bedding, road base and general site works. Suitable for both structural and non-structural use.',
    'images/product-gravel.jpg',
    array['Concrete','Pipe bedding','Road base'],
    array['30-tonne loads','Bulk site runs','Delivery or collect'],
    'Per load', 'Price on request', 70
  ),
  (
    'quarry-dust', 'Quarry dust', 'aggregates', 'Compaction',
    'Fine crushed stone for block making, paving base and controlled fill. Compacts well and drains freely.',
    'images/product-quarry-dust.jpg',
    array['Block making','Paving base','Controlled fill'],
    array['30-tonne loads','Bulk site runs','Delivery or collect'],
    'Per load', 'Price on request', 80
  ),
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

-- ----------------------------------------------------------------------------
-- PROJECTS (9)
-- ----------------------------------------------------------------------------
insert into public.projects
  (slug, title, category, location, materials, description, image_url, status, sort_order)
values
  (
    'labone-residence', 'Labone Residence', 'residential', 'Labone, Accra', 'Blocks & sand',
    'Private residence, Labone, Accra — sharp sand and block supply through the build.',
    'images/project-labone.jpg', 'Completed', 10
  ),
  (
    'oyarifa-gated-community', 'Oyarifa Gated Community', 'residential', 'Oyarifa', '40,000 blocks',
    'Gated community near Oyarifa — 40,000 blocks delivered in five phases.',
    'images/project-tongo.jpg', 'Ongoing', 20
  ),
  (
    'tema-warehouse', 'Tema Warehouse', 'commercial', 'Tema', 'Concrete materials',
    'Commercial development, Tema — chippings and sharp sand for structural concrete.',
    'images/site-2.jpg', 'Completed', 30
  ),
  (
    'pokuase-interchange', 'Pokuase Interchange', 'infrastructure', 'Pokuase', 'Aggregate & fill',
    'Pokuase Interchange approach works — aggregate and fill supply, Greater Accra.',
    'images/project-interchange.jpg', 'Completed', 40
  ),
  (
    'tamale-airport-phase-2', 'Tamale Airport Phase 2', 'infrastructure', 'Tamale', 'Bulk fill',
    'Tamale Airport phase two — bulk fill, gravel and chippings, Northern Region.',
    'images/project-airport.jpg', 'Completed', 50
  ),
  (
    'aflao-road-works', 'Aflao Road Works', 'roads', 'Aflao', 'Quarry materials',
    'Aflao road construction — quarry dust and chippings for base works, Volta Region.',
    'images/project-road.jpg', 'Ongoing', 60
  ),
  (
    'spintex-block-supply', 'Spintex Block Supply', 'commercial', 'Spintex', '6" blocks',
    'Masonry package, Spintex — 6-inch load-bearing blocks supplied and offloaded by our team.',
    'images/project-mason.jpg', 'Completed', 70
  ),
  (
    'tamale-estate', 'Tamale Estate', 'residential', 'Tamale', 'Phased supply',
    'Estate development, Tamale — phased block and sand deliveries on a weekly run.',
    'images/project-tamale.jpg', 'Ongoing', 80
  ),
  (
    'east-legon-clinic', 'East Legon Clinic', 'commercial', 'East Legon', 'Blocks & sand',
    'Clinic extension, East Legon — blockwork and screed sand delivered to programme.',
    'images/site.jpg', 'Completed', 90
  )
on conflict (slug) do nothing;

-- ----------------------------------------------------------------------------
-- TESTIMONIALS (4)
-- ----------------------------------------------------------------------------
insert into public.testimonials
  (name, role, location, quote, rating, avatar_initials, sort_order)
values
  (
    'Kwame Asante', 'Project Manager', 'East Legon',
    'We shifted our sand and block supply to DK Agbo after too many short loads elsewhere. Two years on, their quantities are honest and the trucks come when promised. That is rare in this market.',
    5, 'KA', 10
  ),
  (
    'Abena Mensah', 'Site Engineer', 'Oyarifa',
    'Their team supplied 40,000 blocks to our Oyarifa site in phases without a single failed delivery. The planning before each phase made our masonry programme much easier to run.',
    5, 'AM', 20
  ),
  (
    'Joseph Okine', 'Contractor', 'Tema',
    'We needed chippings delivered to Tema at short notice for a concrete pour. DK Agbo confirmed before 11am and the first trucks were on site that afternoon. Professional from start to finish.',
    5, 'JO', 30
  ),
  (
    'Esi Frimpong', 'Homeowner', 'Pokuase',
    'As a homeowner building my first house, I had plenty of questions. They helped me work out quantities, explained the sand grades and never pushed me to buy more than I needed.',
    5, 'EF', 40
  )
on conflict (name) do nothing;
