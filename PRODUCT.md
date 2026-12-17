# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary user — Cultural Tourists & Visitors**: Domestic and international travelers exploring Guaranda, Bolívar, and the Ecuadorian Andes who want to discover authentic Kichwa culture, learn the community's history and worldview (*Sumak Kawsay*), plan a visit to the territory (Km 19 Vía Riobamba, sector Kasaichi), and support the community by purchasing its traditional products.
- **Secondary users — Direct Product Buyers**: Customers purchasing artisanal *Inti Churi* cheeses, dairy derivatives, and high-altitude agricultural produce through the digital store (`/tienda/`), either for home delivery or community pickup.
- **Tertiary users — Institutional & Academic Partners**: Faculty, students, and partner organizations evaluating or collaborating on the 2024–2027 university outreach project (*Proyecto de Vinculación*) with the Universidad de las Fuerzas Armadas ESPE.

## Product Purpose

Invite tourists and visitors to experience and connect with the living cultural heritage and Andean territory of the **Comunidad Indígena Kichwa Kasaychi ("Inti Churi - Hijos del Sol")**, while enabling direct digital commerce of their artisanal cheeses and local produce to strengthen family livelihoods and preserve cultural identity.

## Positioning

The official cultural, territorial, and commercial platform of a real Kichwa indigenous organization founded in 1981 (uniting 6 communities and 753 inhabitants at 3,000–3,400 m.s.n.m. in Guaranda, Ecuador), combining a 70+ year family cheesemaking tradition (*Inti Churi*) with a multi-year technological outreach initiative backed by ESPE (aligned with UN SDGs 4 and 8).

## Operating Context

- **Architecture**: Static multi-page web application built with Astro 5 (`output: 'static'`), React 19 interactive islands, and Tailwind CSS v4, deployed via GitHub Actions to GitHub Pages at `https://kasaychi.org` (source located in `kasaychi-astro/`).
- **Commerce Workflow**: Customers browse the filterable catalog (`/tienda/`), inspect individual pre-rendered product sheets (`/tienda/[slug]/`), manage a persistent client-side cart (`localStorage`), and complete orders at `/checkout/` by transferring to the community's bank/cooperative account and uploading the payment receipt (image or PDF).
- **Scalability Path**: Product and order operations are decoupled through `src/services/productService.ts` and `src/services/orderService.ts` using a temporary mock data layer (`src/data/products.ts`), ready to be connected to Supabase (PostgreSQL, Storage bucket for transfer receipts, and Auth for a future Administrator order-confirmation module).

## Capabilities and Constraints

- **Cultural & Territorial Experience**:
  - Home (`/`), About Us (`/quienes-somos/`), History (`/quienes-somos/historia/`), Social & Cultural Activities (`/actividades/sociales/`), Economic Activities (`/actividades/economicas/`), Community Projects (`/proyectos/`), Institutional Commitment (`/compromiso/`), Multimedia Gallery (`/multimedia/`), and Location & Directions (`/ubicanos/`).
- **Digital Store & Artisanal Cheesemaking**:
  - Brand story and cheese varieties showcase (`/queso/`).
  - Interactive product catalog with category, price, search, and sort filters (`/tienda/`).
  - Individual product pages with presentation/weight variants, stock, traceability specs, and related items (`/tienda/[slug]/`).
  - Global slide-over shopping cart (`CartDrawer`) and bank-transfer checkout with receipt upload and preview (`/checkout/`).
- **Constraints**:
  - Hosted on GitHub Pages (static HTML/CSS/JS output; no Node.js server runtime).
  - No credit-card payment gateway; checkout relies exclusively on bank transfer details and receipt file upload (`JPG`, `PNG`, `WEBP`, `PDF`).

## Brand Commitments

- **Preserve Existing Copy and Narratives**: All current texts, historical descriptions, quotes, community statistics, and institutional facts across the website are binding and must be preserved during visual refactoring.
- **Core Identity & Symbols**: Retain the community names **Comunidad Kasaychi** and **Inti Churi ("Hijos del Sol")**, Kichwa cultural concepts (*Sumak Kawsay*, *Pachamama*, *Minga*), Andean visual heritage references (*Chacana*, *Wiphala*), the community emblem (`/images/kasaychiLogo2.png`), and the ESPE institutional partnership logo (`/images/espe_logo.png`).

## Evidence on Hand

- **Authentic Visual Assets (`kasaychi-astro/public/images/`)**: Real photographs of Kasaychi's landscapes, streets, school, children, harvest, traditional clothing, festivities (*Inti Raymi*, *Tinku*, *Carnaval*), organizational charts, cheesemaking plant, artisanal cheese varieties (`queso_premium_v2.png`, `queso_mozarella.png`, `queso_oregano.png`, `queso_curado.png`, `QUESO.jpg`), yogurt (`YOGURT.jpg`), milk (`LECHE.jpg`), and community `.mp4` videos.
- **External Media & Geolocation**: Embedded YouTube outreach documentary (`jyadaQmhU8Y`) and interactive Google Maps location for Gallo Rumi / Sector Kasaichi.
- **Verified Community Facts**: Founded in 1981; 753 inhabitants across 6 communities (*Casaichi Arenal*, *Grupo Comunitario Cacuango*, *Casaichi San Antonio*, *Casaichi Chinipamba*, *Casaichi Herapamba*, *Casaichi Llama Corral*); altitude 3,000–3,400 m.s.n.m. (8–15°C); 369 direct outreach beneficiaries; 70+ years of cheesemaking heritage.
- **Absences Not to Fabricate**: Do not invent fake customer testimonials with fabricated person names, unverified certifications, or credit-card payment claims.

## Product Principles

1. **Territory and Living Culture Lead**: Every page should immerse tourists in the real Andean landscape, hospitality, and ancestral identity of Kasaychi before asking for an action.
2. **Intact Narrative Truth**: Visual refactoring must elevate typography, layout, hierarchy, and atmosphere while keeping the community's established texts and factual voice intact.
3. **Trustworthy Community Commerce**: Present artisanal products with clear traceability (origin, altitude, ingredients, presentations) and a transparent, low-friction bank-transfer checkout.
4. **Lightweight & Resilient Delivery**: Favor fast pre-rendered HTML and focused interactive islands so the experience remains responsive on mobile devices and varying network conditions.
