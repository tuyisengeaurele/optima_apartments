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
