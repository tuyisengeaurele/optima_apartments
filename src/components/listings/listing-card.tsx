"use client";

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
