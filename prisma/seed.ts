import { config } from "dotenv";
config({ path: ".env.local" });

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
