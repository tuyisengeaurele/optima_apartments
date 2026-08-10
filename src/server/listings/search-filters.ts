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
