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
