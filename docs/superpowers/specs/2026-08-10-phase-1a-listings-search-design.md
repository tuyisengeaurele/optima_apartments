# Phase 1a: Listings and Public Search — Design

Status: approved
Date: 2026-08-10

## Context

Phase 1 (Marketplace MVP) bundles more than fits one spec/plan/execute cycle cleanly: public browse and search, the landlord/agent listing dashboard with ID verification onboarding, and visit requests plus favorites/saved searches. It's split into three sub-phases, each verified working before the next starts:

- **1a (this spec)**: location data, listing data model, public browse/search/detail pages. No login required, SEO-critical.
- **1b**: landlord/agent dashboard to create and manage listings, national ID verification onboarding.
- **1c**: visit requests with conflict checking, favorites and saved searches with alerts.

1a goes first because it's the part that gets the platform found on Google and gives every later sub-phase something real to point at. Since listing _creation_ doesn't exist yet in 1a, listings are populated via a seed script instead — which the original project brief already calls for regardless ("seed the database with realistic sample Kigali listings").

## Decisions made during brainstorming

- **Photo storage**: Vercel Blob. No separate account/service to wire up given the deployment target is already Vercel.
- **Maps**: Mapbox, over Google Maps, for cheaper scaling and map styling that can actually match the brand palette instead of default Google blue.
- **Search**: plain indexed Postgres `where` clauses, not a dedicated search engine (Algolia/Meilisearch/etc.). Kigali-only listing volume doesn't come close to justifying a separate search service.
- **Amenities**: a fixed, curated enum (not free-form tags), so filtering by amenity is a real indexed relation rather than a string scan.
- **Location seed scope**: Kigali City only — its 3 districts (Gasabo, Kicukiro, Nyarugenge) and their real sectors. Matches the brief's Kigali-only scope for Phase 1.
- **Seed images**: royalty-free placeholder photos (Unsplash), not real property photography, since none exists yet.

## Data model changes

Builds on the Phase 0 schema. Two breaking changes to the `Listing` model from its Phase 0 placeholder shape:

- `photos String[]` → a real `ListingPhoto` model (`id`, `listingId`, `url`, `position`), needed once uploads exist (Vercel Blob returns one URL per file, not a batch) and to support ordering.
- `amenities String[]` → an `AmenityType` enum (`PARKING`, `GENERATOR`, `WATER_TANK`, `BACKUP_WATER`, `SECURITY_GUARD`, `FURNISHED`, `WIFI`, `BALCONY`, `GARDEN`, `ELEVATOR`) plus a `ListingAmenity` join table, so "listings with parking AND generator" is an indexed relational query, not a string-array scan.

New indexes on `Listing`: `@@index([districtId, priceRwf])`, `@@index([sectorId, priceRwf])`, `@@index([latitude, longitude])`.

Seed data populates the location hierarchy: `Province` "Kigali City" → `District` Gasabo/Kicukiro/Nyarugenge → their real `Sector` rows (Kimironko, Kacyiru, Remera, Nyarutarama, Gikondo, and enough others under the correct districts to seed a believable spread of listings). No `Cell`-level seeding yet — not needed for MVP filtering granularity.

## Public routes

All under the `(public)` route group, server-rendered:

- **`/search`**: filters live in the URL query string (`district`, `sector`, `minPrice`, `maxPrice`, `bedrooms`, `furnished`, `amenities`, `lat`, `lng`), so filtered views are real, shareable, bookmarkable URLs — not client-only state. Cursor-paginated (20 per page, `take`/`cursor`, not offset, so pages stay stable as listings are added between requests). Each result is a card: photo, price in RWF (mono font), bedrooms/bathrooms, sector, verified badge if applicable. Filter changes animate the list reflow (Framer Motion `layout`) rather than snapping.
- **`/listings/[id]`**: full detail page — photo gallery, price, district/sector plus a Mapbox pin, bedrooms/bathrooms/furnished, amenities, description, verified badge, owning landlord/agency's name (not phone number — the brief's "messaging replaces raw phone sharing" principle holds even though in-app messaging itself ships later; for now contact info is simply withheld). `generateMetadata` produces real per-listing Open Graph tags, plus `schema.org` `RealEstateListing` JSON-LD for search engine indexing. "Request a visit" is the gated action (prompts login/register if logged out, per the existing pattern from Phase 0's auth flows).
- **Homepage** (`/`, currently a Phase 0 placeholder): replaced with the real hero, an embedded working search (not a static image), and featured listings, per the original brief. Hero visual polish (motion, layout) is in scope here since first impressions matter most on this page.

## Search implementation

- Filters map directly to a Prisma `where` clause: exact match on `districtId`/`sectorId`, `gte`/`lte` on `priceRwf`, `gte` on `bedrooms`, boolean `furnished`, and `AND`-ed `some` relation filters per selected amenity (selecting "parking" and "generator" means listings with both, not either).
- "Near me": the browser Geolocation API supplies the visitor's lat/lng client-side; the server does a cheap bounding-box pre-filter using the `[latitude, longitude]` index, then a Haversine distance calculation in application code on that already-small result set for final sorting. Full PostGIS would be real overkill at Kigali-only MVP scale.
- Default sort is newest-first, with a price sort option.

## Photo upload and amenities (Phase 1a scope)

Uploads and amenity selection _UI_ for landlords ship in Phase 1b (listing creation). Phase 1a only needs the `ListingPhoto` and `ListingAmenity` data to exist and render correctly, populated by the seed script using Unsplash placeholder photo URLs filtered to apartment/interior photography, `next/image` handles responsive serving directly from those URLs — no image processing pipeline in Phase 1a.

## Seed data

Roughly 25–30 listings spread across the neighborhoods the brief names (Kimironko, Kacyiru, Nyarutarama, Kicukiro, Remera) plus a few more real Gasabo/Kicukiro/Nyarugenge sectors for variety. Varied bedroom counts, price ranges, and furnished/unfurnished mix. A handful marked `VERIFIED`, the rest `UNVERIFIED`, so the verified badge has visible contrast. Each listing gets 3–5 placeholder photos and a plausible amenity mix. Owning landlord/agent `User` rows are seeded alongside (not real logins, just FK targets with a name to display).

## Testing

- Unit tests: the search filter query-builder (filter object in, correct Prisma `where` clause out) and the Haversine distance/sort function — both pure functions.
- E2e: one Playwright test covering the logged-out public path for the first time (Phase 0's test only covered auth) — browse `/search`, apply a filter, confirm results narrow, open a listing detail page, confirm it renders.

## Success criteria

Phase 1a is done when: `/search` returns real, filterable Kigali listings from the seeded data with working district/sector/price/bedroom/furnished/amenity/near-me filters; `/listings/[id]` renders full detail pages with correct SEO metadata and JSON-LD; the homepage has a working embedded search; all of this works fully logged out; unit and e2e tests pass; CI is green.
