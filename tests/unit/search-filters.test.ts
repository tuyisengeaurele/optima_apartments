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
