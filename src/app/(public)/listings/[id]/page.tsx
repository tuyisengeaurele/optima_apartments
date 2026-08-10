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
