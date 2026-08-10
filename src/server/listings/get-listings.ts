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
  const lastItem = page[page.length - 1];

  return {
    listings: page,
    nextCursor: hasMore && lastItem ? lastItem.id : null,
  };
}
