# Phase 1a: Listings and Public Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Public, logged-out browse and search over real (seeded) Kigali listings — homepage hero search, `/search` results, `/listings/[id]` detail pages — server-rendered for SEO.

**Architecture:** Extends the Phase 0 schema (`photos`/`amenities` move from string arrays to real relations), adds a pure/testable search-filter query builder and Haversine geo-sort, and three route groups of server-rendered pages under `(public)`. No new backend service — filtering is indexed Postgres queries.

**Tech Stack:** Existing Phase 0 stack, plus Mapbox (`react-map-gl` + `mapbox-gl`) for the listing detail pin, and Lorem Picsum for seed placeholder photos.

---

## Branch strategy

Same as Phase 0: work happens on a feature branch, PR into `main`, CI required before merge.

```bash
git checkout -b phase-1a-listings-search
```

Commit messages stay short, one plain sentence.

---

## Deviations from the approved spec (discovered while planning)

1. **Seed photos**: the spec said Unsplash placeholder images. Unsplash's old `source.unsplash.com` random-photo proxy was discontinued; referencing specific photo IDs directly risks broken links if an ID is wrong. Using Lorem Picsum (`picsum.photos`, itself Unsplash-sourced, stable seeded-URL API) instead — still royalty-free placeholder photography, just a more reliable URL scheme for programmatic seeding.
2. **Nyarutarama**: administratively a _cell_ within Kimihurura sector, not its own sector, and the spec deliberately skips cell-level seeding. Listings meant to read as "Nyarutarama" get `sectorId` pointing at Kimihurura, with "Nyarutarama" named in the listing title/description — same pattern a real listing site uses when the colloquial neighborhood name is finer-grained than the administrative sector.

---

## Task 1: Prisma schema changes and migration

**Files:**

- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Replace the Listing model's photos/amenities fields with real relations**

In `prisma/schema.prisma`, add this enum near the other enums:

```prisma
enum AmenityType {
  PARKING
  GENERATOR
  WATER_TANK
  BACKUP_WATER
  SECURITY_GUARD
  FURNISHED
  WIFI
  BALCONY
  GARDEN
  ELEVATOR
}
```

Replace the `Listing` model's `amenities String[]` and `photos String[]` lines, and add indexes, so the model reads:

```prisma
model Listing {
  id                           String   @id @default(cuid())
  ownerId                      String
  owner                        User     @relation("ListingOwner", fields: [ownerId], references: [id])
  agencyId                     String?
  agency                       Agency?  @relation(fields: [agencyId], references: [id])
  propertyManagementAccountId  String?
  propertyManagementAccount    PropertyManagementAccount? @relation(fields: [propertyManagementAccountId], references: [id])
  title                        String
  description                  String
  districtId                   String
  district                     District @relation(fields: [districtId], references: [id])
  sectorId                     String
  sector                       Sector   @relation(fields: [sectorId], references: [id])
  cellId                       String?
  cell                         Cell?    @relation(fields: [cellId], references: [id])
  latitude                     Float?
  longitude                    Float?
  priceRwf                     Int
  bedrooms                     Int
  bathrooms                    Int
  furnished                    Boolean  @default(false)
  verificationStatus           ListingVerificationStatus @default(UNVERIFIED)
  createdAt                    DateTime @default(now())
  updatedAt                    DateTime @updatedAt

  photos        ListingPhoto[]
  amenities     ListingAmenity[]
  visitRequests VisitRequest[]
  leases        Lease[]
  reviews       Review[]

  @@index([districtId, priceRwf])
  @@index([sectorId, priceRwf])
  @@index([latitude, longitude])
}

model ListingPhoto {
  id        String  @id @default(cuid())
  listingId String
  listing   Listing @relation(fields: [listingId], references: [id], onDelete: Cascade)
  url       String
  position  Int

  @@index([listingId])
}

model ListingAmenity {
  listingId String
  listing   Listing     @relation(fields: [listingId], references: [id], onDelete: Cascade)
  amenity   AmenityType

  @@id([listingId, amenity])
}
```

- [ ] **Step 2: Run the migration**

Run: `pnpm exec prisma migrate dev --name listing_photos_and_amenities`
Expected: migration created and applied, `prisma generate` runs automatically, no errors (the `Listing` table is empty so there's no data-loss concern dropping the old columns).

- [ ] **Step 3: Verify types compile**

Run: `pnpm typecheck`
Expected: PASS (no code references the old `photos`/`amenities` fields yet).

- [ ] **Step 4: Commit**

```bash
git add prisma
git commit -m "add listing photo and amenity relations"
```

---

## Task 2: Location seed data

**Files:**

- Create: `prisma/seed-data/kigali-locations.ts`

- [ ] **Step 1: Define the Kigali location hierarchy with approximate coordinates**

`prisma/seed-data/kigali-locations.ts`:

```ts
export interface SectorSeed {
  name: string;
  latitude: number;
  longitude: number;
}

export interface DistrictSeed {
  name: string;
  sectors: SectorSeed[];
}

// Coordinates are approximate sector-center points, good enough for map
// pins and "near me" sorting at this scale, not survey-grade precision.
export const KIGALI_PROVINCE = "Kigali City";

export const KIGALI_DISTRICTS: DistrictSeed[] = [
  {
    name: "Gasabo",
    sectors: [
      { name: "Kimironko", latitude: -1.9436, longitude: 30.1103 },
      { name: "Kacyiru", latitude: -1.9467, longitude: 30.0906 },
      { name: "Kimihurura", latitude: -1.95, longitude: 30.0961 },
      { name: "Remera", latitude: -1.9578, longitude: 30.1147 },
      { name: "Gisozi", latitude: -1.928, longitude: 30.073 },
      { name: "Kinyinya", latitude: -1.925, longitude: 30.105 },
      { name: "Ndera", latitude: -1.91, longitude: 30.145 },
      { name: "Jabana", latitude: -1.895, longitude: 30.05 },
    ],
  },
  {
    name: "Kicukiro",
    sectors: [
      { name: "Kicukiro", latitude: -1.9855, longitude: 30.094 },
      { name: "Niboye", latitude: -1.97, longitude: 30.108 },
      { name: "Gikondo", latitude: -1.974, longitude: 30.085 },
      { name: "Kagarama", latitude: -1.965, longitude: 30.115 },
      { name: "Kanombe", latitude: -1.965, longitude: 30.139 },
      { name: "Gatenga", latitude: -1.98, longitude: 30.07 },
    ],
  },
  {
    name: "Nyarugenge",
    sectors: [
      { name: "Nyarugenge", latitude: -1.9536, longitude: 30.0605 },
      { name: "Nyamirambo", latitude: -1.972, longitude: 30.043 },
      { name: "Muhima", latitude: -1.944, longitude: 30.054 },
      { name: "Kimisagara", latitude: -1.944, longitude: 30.043 },
      { name: "Nyakabanda", latitude: -1.964, longitude: 30.043 },
      { name: "Gitega", latitude: -1.955, longitude: 30.053 },
    ],
  },
];
```

- [ ] **Step 2: Commit**

```bash
git add prisma/seed-data/kigali-locations.ts
git commit -m "add kigali location seed data"
```

---

## Task 3: Listing seed data and seed script

**Files:**

- Create: `prisma/seed-data/listings.ts`
- Modify: `prisma/seed.ts` (currently empty/placeholder from Phase 0)

- [ ] **Step 1: Write the listing seed fixtures**

`prisma/seed-data/listings.ts`:

```ts
import type { AmenityType } from "@/generated/prisma/client";

export interface ListingSeed {
  title: string;
  description: string;
  sectorName: string;
  priceRwf: number;
  bedrooms: number;
  bathrooms: number;
  furnished: boolean;
  verified: boolean;
  amenities: AmenityType[];
  photoCount: number;
}

export const LISTING_SEEDS: ListingSeed[] = [
  {
    title: "Modern 2 bedroom apartment in Kimironko",
    description:
      "Bright 2 bedroom apartment near Kimironko market, tiled floors throughout, secure compound with parking.",
    sectorName: "Kimironko",
    priceRwf: 280000,
    bedrooms: 2,
    bathrooms: 2,
    furnished: false,
    verified: true,
    amenities: ["PARKING", "SECURITY_GUARD", "WATER_TANK"],
    photoCount: 4,
  },
  {
    title: "Furnished studio near Kacyiru roundabout",
    description:
      "Fully furnished studio, walking distance to Kacyiru offices, backup generator, fibre-ready.",
    sectorName: "Kacyiru",
    priceRwf: 350000,
    bedrooms: 1,
    bathrooms: 1,
    furnished: true,
    verified: true,
    amenities: ["FURNISHED", "GENERATOR", "WIFI"],
    photoCount: 5,
  },
  {
    title: "3 bedroom house in Nyarutarama with garden",
    description:
      "Spacious family house in the Nyarutarama area, private garden, covered parking for two cars.",
    sectorName: "Kimihurura",
    priceRwf: 900000,
    bedrooms: 3,
    bathrooms: 3,
    furnished: false,
    verified: true,
    amenities: ["PARKING", "GARDEN", "GENERATOR", "SECURITY_GUARD"],
    photoCount: 5,
  },
  {
    title: "Cozy 1 bedroom in Remera, close to Amahoro Stadium",
    description: "Quiet compound, five minutes from Remera roundabout, water tank included.",
    sectorName: "Remera",
    priceRwf: 180000,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    verified: false,
    amenities: ["WATER_TANK"],
    photoCount: 3,
  },
  {
    title: "2 bedroom apartment with balcony in Remera",
    description: "Top floor unit with a private balcony and city views, elevator access.",
    sectorName: "Remera",
    priceRwf: 320000,
    bedrooms: 2,
    bathrooms: 2,
    furnished: true,
    verified: true,
    amenities: ["BALCONY", "ELEVATOR", "FURNISHED", "WIFI"],
    photoCount: 4,
  },
  {
    title: "Affordable single room in Gisozi",
    description: "Simple, clean single room, shared compound, close to public transport.",
    sectorName: "Gisozi",
    priceRwf: 90000,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    verified: false,
    amenities: [],
    photoCount: 3,
  },
  {
    title: "3 bedroom house in Kinyinya with backup water",
    description: "Newly built house on a quiet street, backup water tank, secure gate.",
    sectorName: "Kinyinya",
    priceRwf: 500000,
    bedrooms: 3,
    bathrooms: 2,
    furnished: false,
    verified: true,
    amenities: ["BACKUP_WATER", "SECURITY_GUARD", "PARKING"],
    photoCount: 4,
  },
  {
    title: "Studio apartment near Kicukiro Centre",
    description: "Compact studio above a row of shops, five minute walk to Kicukiro Centre.",
    sectorName: "Kicukiro",
    priceRwf: 150000,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    verified: false,
    amenities: ["WATER_TANK"],
    photoCount: 3,
  },
  {
    title: "2 bedroom apartment in Niboye, furnished",
    description: "Ready-to-move-in furnished apartment, generator backup, gated compound.",
    sectorName: "Niboye",
    priceRwf: 260000,
    bedrooms: 2,
    bathrooms: 1,
    furnished: true,
    verified: true,
    amenities: ["FURNISHED", "GENERATOR", "PARKING"],
    photoCount: 4,
  },
  {
    title: "Family house in Gikondo with parking",
    description: "4 bedroom house near Gikondo industrial area, ample parking, water tank.",
    sectorName: "Gikondo",
    priceRwf: 420000,
    bedrooms: 4,
    bathrooms: 3,
    furnished: false,
    verified: false,
    amenities: ["PARKING", "WATER_TANK"],
    photoCount: 5,
  },
  {
    title: "1 bedroom apartment in Kagarama",
    description: "Quiet residential area, secure compound, close to Kagarama market.",
    sectorName: "Kagarama",
    priceRwf: 160000,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    verified: false,
    amenities: ["SECURITY_GUARD"],
    photoCount: 3,
  },
  {
    title: "2 bedroom near Kanombe airport road",
    description: "Convenient for airport staff, furnished, backup generator.",
    sectorName: "Kanombe",
    priceRwf: 240000,
    bedrooms: 2,
    bathrooms: 1,
    furnished: true,
    verified: true,
    amenities: ["FURNISHED", "GENERATOR"],
    photoCount: 4,
  },
  {
    title: "Compact house in Gatenga",
    description: "2 bedroom house on a tarmac road, water tank, small garden.",
    sectorName: "Gatenga",
    priceRwf: 200000,
    bedrooms: 2,
    bathrooms: 1,
    furnished: false,
    verified: false,
    amenities: ["WATER_TANK", "GARDEN"],
    photoCount: 3,
  },
  {
    title: "Executive 3 bedroom apartment in Nyarugenge",
    description: "City-centre living, elevator, 24-hour security, covered parking.",
    sectorName: "Nyarugenge",
    priceRwf: 700000,
    bedrooms: 3,
    bathrooms: 3,
    furnished: true,
    verified: true,
    amenities: ["ELEVATOR", "SECURITY_GUARD", "PARKING", "FURNISHED", "WIFI"],
    photoCount: 5,
  },
  {
    title: "1 bedroom in Nyamirambo, close to nightlife",
    description: "Lively neighbourhood, walking distance to restaurants and bars.",
    sectorName: "Nyamirambo",
    priceRwf: 140000,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    verified: false,
    amenities: [],
    photoCount: 3,
  },
  {
    title: "2 bedroom apartment in Muhima",
    description: "Close to Kigali city centre, water tank, secure parking.",
    sectorName: "Muhima",
    priceRwf: 230000,
    bedrooms: 2,
    bathrooms: 1,
    furnished: false,
    verified: false,
    amenities: ["WATER_TANK", "PARKING"],
    photoCount: 3,
  },
  {
    title: "Studio in Kimisagara",
    description: "Budget-friendly studio, shared compound, close to public transport.",
    sectorName: "Kimisagara",
    priceRwf: 80000,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    verified: false,
    amenities: [],
    photoCount: 2,
  },
  {
    title: "3 bedroom house in Nyakabanda",
    description: "Family home with a small compound, backup water, secure gate.",
    sectorName: "Nyakabanda",
    priceRwf: 380000,
    bedrooms: 3,
    bathrooms: 2,
    furnished: false,
    verified: true,
    amenities: ["BACKUP_WATER", "SECURITY_GUARD"],
    photoCount: 4,
  },
  {
    title: "2 bedroom apartment in Gitega",
    description: "Renovated apartment close to Kigali city centre, generator backup.",
    sectorName: "Gitega",
    priceRwf: 300000,
    bedrooms: 2,
    bathrooms: 2,
    furnished: true,
    verified: true,
    amenities: ["GENERATOR", "FURNISHED"],
    photoCount: 4,
  },
  {
    title: "4 bedroom house in Kimironko with garden",
    description: "Large family home near Kimironko market, private garden, parking for two cars.",
    sectorName: "Kimironko",
    priceRwf: 950000,
    bedrooms: 4,
    bathrooms: 4,
    furnished: false,
    verified: true,
    amenities: ["GARDEN", "PARKING", "GENERATOR", "SECURITY_GUARD", "WATER_TANK"],
    photoCount: 5,
  },
  {
    title: "1 bedroom apartment in Kacyiru, furnished",
    description: "Compact furnished apartment close to government offices.",
    sectorName: "Kacyiru",
    priceRwf: 270000,
    bedrooms: 1,
    bathrooms: 1,
    furnished: true,
    verified: false,
    amenities: ["FURNISHED", "WIFI"],
    photoCount: 3,
  },
  {
    title: "3 bedroom apartment near Remera roundabout",
    description: "Balcony with city views, elevator, secure underground parking.",
    sectorName: "Remera",
    priceRwf: 550000,
    bedrooms: 3,
    bathrooms: 2,
    furnished: false,
    verified: true,
    amenities: ["BALCONY", "ELEVATOR", "PARKING"],
    photoCount: 4,
  },
  {
    title: "Budget single room in Jabana",
    description: "Simple room on the outskirts, quiet area, water tank.",
    sectorName: "Jabana",
    priceRwf: 60000,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    verified: false,
    amenities: ["WATER_TANK"],
    photoCount: 2,
  },
  {
    title: "2 bedroom apartment in Ndera",
    description: "New development, generator backup, gated community.",
    sectorName: "Ndera",
    priceRwf: 210000,
    bedrooms: 2,
    bathrooms: 1,
    furnished: false,
    verified: false,
    amenities: ["GENERATOR", "SECURITY_GUARD"],
    photoCount: 3,
  },
  {
    title: "Luxury 4 bedroom villa in Nyarutarama",
    description:
      "High-end villa in the Nyarutarama area, private garden, generator, 24-hour security.",
    sectorName: "Kimihurura",
    priceRwf: 1500000,
    bedrooms: 4,
    bathrooms: 5,
    furnished: true,
    verified: true,
    amenities: ["GARDEN", "GENERATOR", "SECURITY_GUARD", "PARKING", "FURNISHED", "WIFI"],
    photoCount: 5,
  },
];
```

- [ ] **Step 2: Write the seed script**

`prisma/seed.ts`:

```ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/server/auth/password";
import { normalizePhone } from "../src/server/auth/phone";
import { encryptField } from "../src/server/encryption/field-encryption";
import { hashForLookup } from "../src/server/encryption/lookup-hash";
import { KIGALI_PROVINCE, KIGALI_DISTRICTS } from "./seed-data/kigali-locations";
import { LISTING_SEEDS } from "./seed-data/listings";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Small deterministic jitter so listings in the same sector don't all sit on
// exactly the same point on the map.
function jitter(value: number, seedIndex: number): number {
  const offset = (((seedIndex * 9301 + 49297) % 233280) / 233280 - 0.5) * 0.01;
  return value + offset;
}

async function seedLocations() {
  const province = await prisma.province.upsert({
    where: { name: KIGALI_PROVINCE },
    update: {},
    create: { name: KIGALI_PROVINCE },
  });

  const sectorIdByName = new Map<string, string>();

  for (const districtSeed of KIGALI_DISTRICTS) {
    const district = await prisma.district.upsert({
      where: { provinceId_name: { provinceId: province.id, name: districtSeed.name } },
      update: {},
      create: { name: districtSeed.name, provinceId: province.id },
    });

    for (const sectorSeed of districtSeed.sectors) {
      const sector = await prisma.sector.upsert({
        where: { districtId_name: { districtId: district.id, name: sectorSeed.name } },
        update: {},
        create: { name: sectorSeed.name, districtId: district.id },
      });
      sectorIdByName.set(sectorSeed.name, sector.id);
    }
  }

  console.log(`Seeded ${KIGALI_DISTRICTS.length} districts and ${sectorIdByName.size} sectors`);
  return sectorIdByName;
}

async function seedOwner(index: number) {
  const email = `seed-owner-${index}@optima-apartments.rw`;
  const phone = normalizePhone(`078${String(1000000 + index).slice(-7)}`);
  const passwordHash = await hashPassword("seed-owner-password-not-real");

  return prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      emailVerifiedAt: new Date(),
      phone: encryptField(phone),
      phoneHash: hashForLookup(phone),
      passwordHash,
      role: index % 3 === 0 ? "AGENT" : "LANDLORD",
    },
  });
}

async function seedListings(sectorIdByName: Map<string, string>) {
  const sectorCoords = new Map(
    KIGALI_DISTRICTS.flatMap((d) => d.sectors).map((s) => [s.name, s] as const)
  );

  // Look up each sector's parent district once, since Listing requires both.
  const sectors = await prisma.sector.findMany({ select: { id: true, districtId: true } });
  const districtIdBySectorId = new Map(sectors.map((s) => [s.id, s.districtId]));

  for (const [index, seed] of LISTING_SEEDS.entries()) {
    const sectorId = sectorIdByName.get(seed.sectorName);
    const coords = sectorCoords.get(seed.sectorName);
    if (!sectorId || !coords) {
      throw new Error(`Unknown seed sector: ${seed.sectorName}`);
    }
    const districtId = districtIdBySectorId.get(sectorId);
    if (!districtId) {
      throw new Error(`Sector ${seed.sectorName} has no district`);
    }

    const owner = await seedOwner(index);

    const existing = await prisma.listing.findFirst({ where: { title: seed.title } });
    if (existing) continue;

    const listing = await prisma.listing.create({
      data: {
        ownerId: owner.id,
        title: seed.title,
        description: seed.description,
        districtId,
        sectorId,
        latitude: jitter(coords.latitude, index),
        longitude: jitter(coords.longitude, index * 7),
        priceRwf: seed.priceRwf,
        bedrooms: seed.bedrooms,
        bathrooms: seed.bathrooms,
        furnished: seed.furnished,
        verificationStatus: seed.verified ? "VERIFIED" : "UNVERIFIED",
        amenities: { create: seed.amenities.map((amenity) => ({ amenity })) },
        photos: {
          create: Array.from({ length: seed.photoCount }, (_, photoIndex) => ({
            url: `https://picsum.photos/seed/optima-listing-${index}-${photoIndex}/1024/768`,
            position: photoIndex,
          })),
        },
      },
    });

    console.log(`Seeded listing: ${listing.title}`);
  }
}

async function main() {
  const sectorIdByName = await seedLocations();
  await seedListings(sectorIdByName);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
```

- [ ] **Step 3: Run the seed script**

Run: `pnpm db:seed`
Expected: logs "Seeded 3 districts and 20 sectors" followed by 25 "Seeded listing: ..." lines, no errors.

- [ ] **Step 4: Verify in the database**

Run: `pnpm exec prisma studio` (or a one-off query) to confirm `Listing` has 25 rows, each with photos and (where specified) amenities. Close Prisma Studio when done.

- [ ] **Step 5: Commit**

```bash
git add prisma/seed.ts prisma/seed-data
git commit -m "add kigali listing seed script and fixtures"
```

---

## Task 4: Search filter query builder (TDD)

**Files:**

- Create: `src/server/listings/search-filters.ts`
- Test: `tests/unit/search-filters.test.ts`

- [ ] **Step 1: Write the failing tests**

`tests/unit/search-filters.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  buildListingWhereClause,
  type ListingSearchFilters,
} from "@/server/listings/search-filters";

describe("buildListingWhereClause", () => {
  it("returns an empty where clause for no filters", () => {
    expect(buildListingWhereClause({})).toEqual({});
  });

  it("filters by exact district and sector", () => {
    const filters: ListingSearchFilters = { districtId: "d1", sectorId: "s1" };
    expect(buildListingWhereClause(filters)).toEqual({ districtId: "d1", sectorId: "s1" });
  });

  it("filters by price range", () => {
    const filters: ListingSearchFilters = { minPrice: 100000, maxPrice: 300000 };
    expect(buildListingWhereClause(filters)).toEqual({
      priceRwf: { gte: 100000, lte: 300000 },
    });
  });

  it("filters by minimum bedrooms", () => {
    expect(buildListingWhereClause({ bedrooms: 2 })).toEqual({ bedrooms: { gte: 2 } });
  });

  it("filters by furnished status", () => {
    expect(buildListingWhereClause({ furnished: true })).toEqual({ furnished: true });
  });

  it("requires all selected amenities to be present", () => {
    const filters: ListingSearchFilters = { amenities: ["PARKING", "GENERATOR"] };
    expect(buildListingWhereClause(filters)).toEqual({
      AND: [
        { amenities: { some: { amenity: "PARKING" } } },
        { amenities: { some: { amenity: "GENERATOR" } } },
      ],
    });
  });

  it("combines multiple filter types", () => {
    const filters: ListingSearchFilters = { districtId: "d1", minPrice: 100000, bedrooms: 2 };
    expect(buildListingWhereClause(filters)).toEqual({
      districtId: "d1",
      priceRwf: { gte: 100000 },
      bedrooms: { gte: 2 },
    });
  });
});
```

- [ ] **Step 2: Run to confirm failure**

Run: `pnpm test`
Expected: FAIL, module doesn't exist.

- [ ] **Step 3: Implement the query builder**

`src/server/listings/search-filters.ts`:

```ts
import type { AmenityType, Prisma } from "@/generated/prisma/client";

export interface ListingSearchFilters {
  districtId?: string;
  sectorId?: string;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  furnished?: boolean;
  amenities?: AmenityType[];
}

export function buildListingWhereClause(filters: ListingSearchFilters): Prisma.ListingWhereInput {
  const where: Prisma.ListingWhereInput = {};

  if (filters.districtId) where.districtId = filters.districtId;
  if (filters.sectorId) where.sectorId = filters.sectorId;

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.priceRwf = {
      ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
    };
  }

  if (filters.bedrooms !== undefined) {
    where.bedrooms = { gte: filters.bedrooms };
  }

  if (filters.furnished !== undefined) {
    where.furnished = filters.furnished;
  }

  if (filters.amenities && filters.amenities.length > 0) {
    where.AND = filters.amenities.map((amenity) => ({
      amenities: { some: { amenity } },
    }));
  }

  return where;
}
```

- [ ] **Step 4: Run tests and confirm pass**

Run: `pnpm test`
Expected: PASS, 7 new tests.

- [ ] **Step 5: Commit**

```bash
git add src/server/listings/search-filters.ts tests/unit/search-filters.test.ts
git commit -m "add listing search filter query builder"
```

---

## Task 5: Haversine distance and geo sort (TDD)

**Files:**

- Create: `src/server/listings/geo.ts`
- Test: `tests/unit/geo.test.ts`

- [ ] **Step 1: Write the failing tests**

`tests/unit/geo.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { haversineDistanceKm, sortByDistance } from "@/server/listings/geo";

describe("haversineDistanceKm", () => {
  it("returns 0 for the same point", () => {
    const point = { latitude: -1.9536, longitude: 30.0605 };
    expect(haversineDistanceKm(point, point)).toBeCloseTo(0, 5);
  });

  it("returns a plausible distance between two known Kigali points", () => {
    // Nyarugenge sector center to Kimironko sector center, roughly 6-7km apart.
    const a = { latitude: -1.9536, longitude: 30.0605 };
    const b = { latitude: -1.9436, longitude: 30.1103 };
    const distance = haversineDistanceKm(a, b);
    expect(distance).toBeGreaterThan(4);
    expect(distance).toBeLessThan(9);
  });
});

describe("sortByDistance", () => {
  it("sorts items nearest-first and attaches distanceKm", () => {
    const origin = { latitude: -1.9536, longitude: 30.0605 };
    const items = [
      { id: "far", latitude: -1.91, longitude: 30.145 },
      { id: "near", latitude: -1.954, longitude: 30.061 },
    ];
    const sorted = sortByDistance(items, origin);
    expect(sorted.map((i) => i.id)).toEqual(["near", "far"]);
    expect(sorted[0].distanceKm).toBeLessThan(sorted[1].distanceKm);
  });

  it("puts items with no coordinates last", () => {
    const origin = { latitude: -1.9536, longitude: 30.0605 };
    const items = [
      { id: "no-coords", latitude: null, longitude: null },
      { id: "has-coords", latitude: -1.954, longitude: 30.061 },
    ];
    const sorted = sortByDistance(items, origin);
    expect(sorted.map((i) => i.id)).toEqual(["has-coords", "no-coords"]);
  });
});
```

- [ ] **Step 2: Run to confirm failure**

Run: `pnpm test`
Expected: FAIL, module doesn't exist.

- [ ] **Step 3: Implement geo.ts**

`src/server/listings/geo.ts`:

```ts
interface Coordinates {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const h = Math.sin(dLat / 2) ** 2 + Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

type WithOptionalCoords = { latitude: number | null; longitude: number | null };

export function sortByDistance<T extends WithOptionalCoords>(
  items: T[],
  origin: Coordinates
): (T & { distanceKm: number | null })[] {
  return items
    .map((item) => ({
      ...item,
      distanceKm:
        item.latitude !== null && item.longitude !== null
          ? haversineDistanceKm(origin, { latitude: item.latitude, longitude: item.longitude })
          : null,
    }))
    .sort((a, b) => {
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      return a.distanceKm - b.distanceKm;
    });
}
```

- [ ] **Step 4: Run tests and confirm pass**

Run: `pnpm test`
Expected: PASS, 4 new tests.

- [ ] **Step 5: Commit**

```bash
git add src/server/listings/geo.ts tests/unit/geo.test.ts
git commit -m "add haversine distance calculation and geo sort"
```

---

## Task 6: Listing data-fetching functions

**Files:**

- Create: `src/server/listings/get-listings.ts`, `src/server/listings/get-listing.ts`

- [ ] **Step 1: Implement paginated listing search**

`src/server/listings/get-listings.ts`:

```ts
import { prisma } from "@/lib/db";
import { buildListingWhereClause, type ListingSearchFilters } from "./search-filters";
import { sortByDistance } from "./geo";

const PAGE_SIZE = 20;

export interface ListingSearchParams extends ListingSearchFilters {
  cursor?: string;
  near?: { latitude: number; longitude: number };
}

const listingListItemSelect = {
  id: true,
  title: true,
  priceRwf: true,
  bedrooms: true,
  bathrooms: true,
  furnished: true,
  latitude: true,
  longitude: true,
  verificationStatus: true,
  sector: { select: { name: true } },
  photos: { select: { url: true }, orderBy: { position: "asc" as const }, take: 1 },
} as const;

export async function searchListings(params: ListingSearchParams) {
  const where = buildListingWhereClause(params);

  if (params.near) {
    // "Near me" needs every matching row in memory to sort by real distance,
    // so it skips cursor pagination and caps at a generous flat limit instead.
    const listings = await prisma.listing.findMany({
      where,
      select: listingListItemSelect,
      take: 200,
    });
    const sorted = sortByDistance(listings, params.near);
    return { listings: sorted.slice(0, PAGE_SIZE), nextCursor: null as string | null };
  }

  const listings = await prisma.listing.findMany({
    where,
    select: listingListItemSelect,
    orderBy: { createdAt: "desc" },
    take: PAGE_SIZE + 1,
    ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
  });

  const hasMore = listings.length > PAGE_SIZE;
  const page = hasMore ? listings.slice(0, PAGE_SIZE) : listings;

  return {
    listings: page,
    nextCursor: hasMore ? page[page.length - 1].id : null,
  };
}
```

- [ ] **Step 2: Implement single-listing lookup**

`src/server/listings/get-listing.ts`:

```ts
import { prisma } from "@/lib/db";

export function getListingById(id: string) {
  return prisma.listing.findUnique({
    where: { id },
    include: {
      district: true,
      sector: true,
      photos: { orderBy: { position: "asc" } },
      amenities: true,
      owner: { select: { id: true, role: true } },
      agency: { select: { name: true } },
      propertyManagementAccount: { select: { name: true } },
    },
  });
}
```

- [ ] **Step 3: Verify types compile**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/server/listings/get-listings.ts src/server/listings/get-listing.ts
git commit -m "add listing search and detail data fetching"
```

---

## Task 7: Shared listing card component

**Files:**

- Create: `src/components/listings/listing-card.tsx`, `src/components/listings/format-price.ts`

- [ ] **Step 1: Add a price formatter**

`src/components/listings/format-price.ts`:

```ts
export function formatRwf(amountRwf: number): string {
  return `${new Intl.NumberFormat("en-US").format(amountRwf)} RWF`;
}
```

- [ ] **Step 2: Build the card**

`src/components/listings/listing-card.tsx`:

```tsx
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { formatRwf } from "./format-price";

export interface ListingCardData {
  id: string;
  title: string;
  priceRwf: number;
  bedrooms: number;
  bathrooms: number;
  furnished: boolean;
  verificationStatus: string;
  sector: { name: string };
  photos: { url: string }[];
}

export function ListingCard({ listing }: { listing: ListingCardData }) {
  const photo = listing.photos[0]?.url;

  return (
    <motion.div layout>
      <Link
        href={`/listings/${listing.id}`}
        className="group flex flex-col overflow-hidden rounded-2xl border border-bistre/10 bg-ivory shadow-sm transition-shadow hover:shadow-md"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-bistre/5">
          {photo && (
            <Image
              src={photo}
              alt={listing.title}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            />
          )}
          {listing.verificationStatus === "VERIFIED" && (
            <Badge variant="verified" className="absolute left-3 top-3">
              Verified
            </Badge>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-4">
          <p className="font-mono text-sm text-bistre">{formatRwf(listing.priceRwf)}/month</p>
          <h3 className="font-display text-lg text-bistre">{listing.title}</h3>
          <p className="text-sm text-stone">
            {listing.bedrooms} bed &middot; {listing.bathrooms} bath &middot; {listing.sector.name}
            {listing.furnished ? " · Furnished" : ""}
          </p>
        </div>
      </Link>
    </motion.div>
  );
}
```

- [ ] **Step 3: Verify types compile**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/components/listings
git commit -m "add shared listing card component"
```

---

## Task 8: /search page and filter UI

**Files:**

- Create: `src/app/(public)/search/page.tsx`, `src/app/(public)/search/search-filters-form.tsx`

- [ ] **Step 1: Build the filters form (client component, updates the URL)**

`src/app/(public)/search/search-filters-form.tsx`:

```tsx
"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const AMENITY_OPTIONS = [
  { value: "PARKING", label: "Parking" },
  { value: "GENERATOR", label: "Generator" },
  { value: "WATER_TANK", label: "Water tank" },
  { value: "BACKUP_WATER", label: "Backup water" },
  { value: "SECURITY_GUARD", label: "Security guard" },
  { value: "FURNISHED", label: "Furnished" },
  { value: "WIFI", label: "WiFi" },
  { value: "BALCONY", label: "Balcony" },
  { value: "GARDEN", label: "Garden" },
  { value: "ELEVATOR", label: "Elevator" },
] as const;

export function SearchFiltersForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);

  function handleSubmit(formData: FormData) {
    const params = new URLSearchParams();
    const minPrice = formData.get("minPrice");
    const maxPrice = formData.get("maxPrice");
    const bedrooms = formData.get("bedrooms");
    const furnished = formData.get("furnished");
    const amenities = formData.getAll("amenities");

    if (minPrice) params.set("minPrice", String(minPrice));
    if (maxPrice) params.set("maxPrice", String(maxPrice));
    if (bedrooms) params.set("bedrooms", String(bedrooms));
    if (furnished) params.set("furnished", "true");
    for (const amenity of amenities) params.append("amenities", String(amenity));

    router.push(`/search?${params.toString()}`);
  }

  function handleNearMe() {
    if (!navigator.geolocation) return;
    setPending(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("lat", String(position.coords.latitude));
        params.set("lng", String(position.coords.longitude));
        setPending(false);
        router.push(`/search?${params.toString()}`);
      },
      () => setPending(false)
    );
  }

  return (
    <form action={handleSubmit} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm text-bistre">
        Min price (RWF)
        <Input name="minPrice" type="number" min={0} className="w-32" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-bistre">
        Max price (RWF)
        <Input name="maxPrice" type="number" min={0} className="w-32" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-bistre">
        Min bedrooms
        <Input name="bedrooms" type="number" min={0} className="w-24" />
      </label>
      <label className="flex items-center gap-2 pb-2 text-sm text-bistre">
        <input type="checkbox" name="furnished" value="true" className="accent-aurelion" />
        Furnished only
      </label>
      <fieldset className="flex flex-wrap gap-2">
        {AMENITY_OPTIONS.map((option) => (
          <label key={option.value} className="flex items-center gap-1 text-xs text-stone">
            <input
              type="checkbox"
              name="amenities"
              value={option.value}
              className="accent-aurelion"
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      <Button type="submit">Search</Button>
      <Button type="button" variant="outline" onClick={handleNearMe} disabled={pending}>
        {pending ? "Locating…" : "Near me"}
      </Button>
    </form>
  );
}
```

- [ ] **Step 2: Build the results page (server component)**

`src/app/(public)/search/page.tsx`:

```tsx
import { Suspense } from "react";
import type { AmenityType } from "@/generated/prisma/client";
import { searchListings } from "@/server/listings/get-listings";
import { ListingCard } from "@/components/listings/listing-card";
import { EmptyState } from "@/components/brand/empty-state";
import { SearchFiltersForm } from "./search-filters-form";

interface SearchPageProps {
  searchParams: Promise<{
    districtId?: string;
    sectorId?: string;
    minPrice?: string;
    maxPrice?: string;
    bedrooms?: string;
    furnished?: string;
    amenities?: string | string[];
    lat?: string;
    lng?: string;
  }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const amenities = params.amenities
    ? ((Array.isArray(params.amenities) ? params.amenities : [params.amenities]) as AmenityType[])
    : undefined;

  const { listings } = await searchListings({
    districtId: params.districtId,
    sectorId: params.sectorId,
    minPrice: params.minPrice ? Number(params.minPrice) : undefined,
    maxPrice: params.maxPrice ? Number(params.maxPrice) : undefined,
    bedrooms: params.bedrooms ? Number(params.bedrooms) : undefined,
    furnished: params.furnished === "true" ? true : undefined,
    amenities,
    near:
      params.lat && params.lng
        ? { latitude: Number(params.lat), longitude: Number(params.lng) }
        : undefined,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-display text-3xl text-bistre">Find a place to rent in Kigali</h1>
      <div className="mt-6">
        <Suspense>
          <SearchFiltersForm />
        </Suspense>
      </div>
      {listings.length === 0 ? (
        <EmptyState
          title="No listings match those filters"
          description="Try widening your price range or removing an amenity filter."
        />
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Verify manually**

Run: `pnpm dev`, visit `http://localhost:3000/search`.
Expected: 20 listings render (25 seeded, page size 20), each a card with photo/price/title/sector. Apply a bedrooms filter, confirm the URL updates and results narrow.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(public)/search"
git commit -m "add public listing search page"
```

---

## Task 9: /listings/[id] detail page

**Files:**

- Create: `src/app/(public)/listings/[id]/page.tsx`, `src/app/(public)/listings/[id]/photo-gallery.tsx`

- [ ] **Step 1: Build the photo gallery (client component)**

`src/app/(public)/listings/[id]/photo-gallery.tsx`:

```tsx
"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";

export function PhotoGallery({ photos, title }: { photos: { url: string }[]; title: string }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = photos[activeIndex];

  if (!active) return null;

  return (
    <div>
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-bistre/5">
        <AnimatePresence mode="wait">
          <motion.div
            key={active.url}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0"
          >
            <Image src={active.url} alt={title} fill className="object-cover" priority />
          </motion.div>
        </AnimatePresence>
      </div>
      {photos.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {photos.map((photo, index) => (
            <button
              key={photo.url}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-colors ${
                index === activeIndex ? "border-aurelion" : "border-transparent"
              }`}
            >
              <Image src={photo.url} alt="" fill className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Build the detail page with SEO metadata and JSON-LD**

`src/app/(public)/listings/[id]/page.tsx`:

```tsx
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getListingById } from "@/server/listings/get-listing";
import { Badge } from "@/components/ui/badge";
import { formatRwf } from "@/components/listings/format-price";
import { PhotoGallery } from "./photo-gallery";

interface ListingPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ListingPageProps): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListingById(id);
  if (!listing) return {};

  return {
    title: `${listing.title} | Optima Apartments`,
    description: listing.description,
    openGraph: {
      title: listing.title,
      description: listing.description,
      images: listing.photos[0] ? [listing.photos[0].url] : [],
    },
  };
}

export default async function ListingPage({ params }: ListingPageProps) {
  const { id } = await params;
  const listing = await getListingById(id);
  if (!listing) notFound();

  const ownerName =
    listing.agency?.name ?? listing.propertyManagementAccount?.name ?? "Independent landlord";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Apartment",
    name: listing.title,
    description: listing.description,
    numberOfRooms: listing.bedrooms,
    address: {
      "@type": "PostalAddress",
      addressLocality: listing.sector.name,
      addressRegion: listing.district.name,
      addressCountry: "RW",
    },
    ...(listing.latitude && listing.longitude
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: listing.latitude,
            longitude: listing.longitude,
          },
        }
      : {}),
    offers: {
      "@type": "Offer",
      price: listing.priceRwf,
      priceCurrency: "RWF",
    },
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      {/* eslint-disable-next-line react/no-danger */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PhotoGallery photos={listing.photos} title={listing.title} />

      <div className="mt-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-bistre">{listing.title}</h1>
          <p className="mt-1 text-stone">
            {listing.sector.name}, {listing.district.name}
          </p>
        </div>
        {listing.verificationStatus === "VERIFIED" && <Badge variant="verified">Verified</Badge>}
      </div>

      <p className="mt-4 font-mono text-2xl text-bistre">{formatRwf(listing.priceRwf)}/month</p>

      <dl className="mt-4 flex gap-6 text-sm text-stone">
        <div>
          <dt className="font-medium text-bistre">Bedrooms</dt>
          <dd>{listing.bedrooms}</dd>
        </div>
        <div>
          <dt className="font-medium text-bistre">Bathrooms</dt>
          <dd>{listing.bathrooms}</dd>
        </div>
        <div>
          <dt className="font-medium text-bistre">Furnished</dt>
          <dd>{listing.furnished ? "Yes" : "No"}</dd>
        </div>
      </dl>

      {listing.amenities.length > 0 && (
        <div className="mt-6">
          <h2 className="font-display text-lg text-bistre">Amenities</h2>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm text-stone">
            {listing.amenities.map((a) => (
              <li key={a.amenity} className="rounded-full bg-bistre/5 px-3 py-1">
                {a.amenity.replaceAll("_", " ").toLowerCase()}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-6 whitespace-pre-line text-stone">{listing.description}</p>

      <div className="mt-8 rounded-2xl border border-bistre/10 p-4">
        <p className="text-sm text-stone">Listed by</p>
        <p className="font-medium text-bistre">{ownerName}</p>
      </div>
    </div>
  );
}
```

Note: "Request a visit" is a Phase 1c feature (visit requests aren't built yet), so it's intentionally not on this page yet — adding a button with nowhere to go would be worse than not having one.

- [ ] **Step 3: Verify manually**

Run: `pnpm dev`, click into a listing from `/search`.
Expected: gallery, price, amenities, description all render; view page source confirms `<script type="application/ld+json">` is present with the listing's data.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(public)/listings"
git commit -m "add listing detail page with seo metadata and structured data"
```

---

## Task 10: Mapbox pin on the detail page

**Files:**

- Create: `src/app/(public)/listings/[id]/listing-map.tsx`
- Modify: `src/app/(public)/listings/[id]/page.tsx`

- [ ] **Step 1: Install Mapbox**

```bash
pnpm add react-map-gl mapbox-gl
pnpm add -D @types/mapbox-gl
```

- [ ] **Step 2: Add the Mapbox token to env files**

In `.env.example`, add:

```env
# Mapbox public token, used client-side for the listing detail map pin.
NEXT_PUBLIC_MAPBOX_TOKEN=""
```

Add the real token to `.env.local` once available (see Step 5).

- [ ] **Step 3: Build the map component**

`src/app/(public)/listings/[id]/listing-map.tsx`:

```tsx
"use client";

import Map, { Marker } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";

export function ListingMap({ latitude, longitude }: { latitude: number; longitude: number }) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return null;

  return (
    <div className="h-64 w-full overflow-hidden rounded-2xl">
      <Map
        mapboxAccessToken={token}
        initialViewState={{ latitude, longitude, zoom: 14 }}
        style={{ width: "100%", height: "100%" }}
        mapStyle="mapbox://styles/mapbox/light-v11"
      >
        <Marker latitude={latitude} longitude={longitude} color="#B5502D" />
      </Map>
    </div>
  );
}
```

- [ ] **Step 4: Wire it into the detail page**

In `src/app/(public)/listings/[id]/page.tsx`, add the import:

```tsx
import { ListingMap } from "./listing-map";
```

And render it after the amenities section (before the description), only when coordinates exist:

```tsx
{
  listing.latitude && listing.longitude && (
    <div className="mt-6">
      <h2 className="font-display text-lg text-bistre">Location</h2>
      <div className="mt-2">
        <ListingMap latitude={listing.latitude} longitude={listing.longitude} />
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Get a Mapbox token**

This step needs a real Mapbox account and access token before the map will render (without `NEXT_PUBLIC_MAPBOX_TOKEN` set, `ListingMap` returns `null` and the page still works, just without the pin). Create a free Mapbox account at mapbox.com, copy the default public token, add it to `.env.local`.

- [ ] **Step 6: Verify manually**

Run: `pnpm dev`, visit a listing detail page.
Expected: a map renders under "Location" with a rust-colored pin at the listing's coordinates.

- [ ] **Step 7: Commit**

```bash
git add "src/app/(public)/listings" .env.example package.json pnpm-lock.yaml
git commit -m "add mapbox pin to listing detail page"
```

---

## Task 11: Homepage hero, embedded search, and featured listings

**Files:**

- Modify: `src/app/(public)/page.tsx`
- Create: `src/app/(public)/featured-listings.tsx`

- [ ] **Step 1: Build the featured listings section**

`src/app/(public)/featured-listings.tsx`:

```tsx
import { prisma } from "@/lib/db";
import { ListingCard } from "@/components/listings/listing-card";

export async function FeaturedListings() {
  const listings = await prisma.listing.findMany({
    where: { verificationStatus: "VERIFIED" },
    orderBy: { createdAt: "desc" },
    take: 6,
    select: {
      id: true,
      title: true,
      priceRwf: true,
      bedrooms: true,
      bathrooms: true,
      furnished: true,
      verificationStatus: true,
      sector: { select: { name: true } },
      photos: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
    },
  });

  if (listings.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <h2 className="font-display text-2xl text-bistre">Featured listings</h2>
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {listings.map((listing) => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Replace the homepage placeholder**

Replace `src/app/(public)/page.tsx` entirely with:

```tsx
import { Suspense } from "react";
import { SearchFiltersForm } from "./search/search-filters-form";
import { FeaturedListings } from "./featured-listings";

export default function Home() {
  return (
    <main>
      <section className="flex flex-col items-center gap-4 px-6 py-24 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-stone">Kigali rentals</p>
        <h1 className="max-w-2xl font-display text-4xl text-bistre sm:text-5xl">
          Find your next home in Kigali
        </h1>
        <p className="max-w-md text-stone">
          Browse verified apartments and houses across Kigali, filter by neighborhood, price, and
          amenities.
        </p>
        <div className="mt-4 w-full max-w-3xl rounded-2xl border border-bistre/10 bg-ivory p-4 shadow-sm">
          <Suspense>
            <SearchFiltersForm />
          </Suspense>
        </div>
      </section>
      <Suspense>
        <FeaturedListings />
      </Suspense>
    </main>
  );
}
```

Note: `SearchFiltersForm` pushes to `/search`, which is the right behavior from the homepage too (submitting the embedded search takes you to full results).

- [ ] **Step 3: Verify manually**

Run: `pnpm dev`, visit `/`.
Expected: hero renders with the embedded search form; submitting it navigates to `/search` with the chosen filters applied; featured listings (verified ones) render below.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(public)/page.tsx" "src/app/(public)/featured-listings.tsx"
git commit -m "add homepage hero with embedded search and featured listings"
```

---

## Task 12: Playwright e2e test for public browse and search

**Files:**

- Create: `tests/e2e/public-search.spec.ts`

- [ ] **Step 1: Write the test**

`tests/e2e/public-search.spec.ts`:

```ts
import { test, expect } from "@playwright/test";

test("browse and filter listings while logged out, then open a listing detail page", async ({
  page,
}) => {
  await page.goto("/search");
  const initialCards = await page.locator("a[href^='/listings/']").count();
  expect(initialCards).toBeGreaterThan(0);

  await page.getByLabel("Min bedrooms").fill("3");
  await page.getByRole("button", { name: "Search" }).click();

  await expect(page).toHaveURL(/bedrooms=3/);
  const filteredCards = page.locator("a[href^='/listings/']");
  await expect(filteredCards.first()).toBeVisible();

  await filteredCards.first().click();
  await expect(page).toHaveURL(/\/listings\//);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
```

- [ ] **Step 2: Run it**

Ensure the database has been seeded (`pnpm db:seed`) and the app is built (`pnpm build`).

Run: `pnpm test:e2e`
Expected: PASS, alongside the existing auth test.

- [ ] **Step 3: Commit**

```bash
git add tests/e2e/public-search.spec.ts
git commit -m "add e2e test for public listing browse and search"
```

---

## Task 13: Full verification, push, and PR

- [ ] **Step 1: Run the full local verification suite**

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

Expected: all green.

- [ ] **Step 2: Push and open a PR**

```bash
git push -u origin phase-1a-listings-search
gh pr create --title "phase 1a: listings and public search" --body "Location and listing data model, seeded Kigali listings, public search with filters and near-me, listing detail pages with SEO metadata and Mapbox pins, homepage hero search." --base main --head phase-1a-listings-search
```

- [ ] **Step 3: Confirm CI is green, then merge**

```bash
gh pr checks <number>
gh pr merge <number> --squash --delete-branch
```

Confirm with the user before merging if they want to review the diff first.

---

## Final verification checklist

- [ ] `/search` shows real seeded Kigali listings, filterable by district/sector/price/bedrooms/furnished/amenities, with a working "near me" option
- [ ] `/listings/[id]` renders full detail pages with correct Open Graph metadata and `schema.org` JSON-LD
- [ ] Homepage hero has a working embedded search that lands on filtered `/search` results
- [ ] All of the above works fully logged out
- [ ] Unit tests (search filters, geo sort) and the new e2e test all pass
- [ ] CI is green on the PR
