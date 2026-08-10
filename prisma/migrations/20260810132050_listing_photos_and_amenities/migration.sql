/*
  Warnings:

  - You are about to drop the column `amenities` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `photos` on the `Listing` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "AmenityType" AS ENUM ('PARKING', 'GENERATOR', 'WATER_TANK', 'BACKUP_WATER', 'SECURITY_GUARD', 'FURNISHED', 'WIFI', 'BALCONY', 'GARDEN', 'ELEVATOR');

-- AlterTable
ALTER TABLE "Listing" DROP COLUMN "amenities",
DROP COLUMN "photos";

-- CreateTable
CREATE TABLE "ListingPhoto" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "ListingPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ListingAmenity" (
    "listingId" TEXT NOT NULL,
    "amenity" "AmenityType" NOT NULL,

    CONSTRAINT "ListingAmenity_pkey" PRIMARY KEY ("listingId","amenity")
);

-- CreateIndex
CREATE INDEX "ListingPhoto_listingId_idx" ON "ListingPhoto"("listingId");

-- CreateIndex
CREATE INDEX "Listing_districtId_priceRwf_idx" ON "Listing"("districtId", "priceRwf");

-- CreateIndex
CREATE INDEX "Listing_sectorId_priceRwf_idx" ON "Listing"("sectorId", "priceRwf");

-- CreateIndex
CREATE INDEX "Listing_latitude_longitude_idx" ON "Listing"("latitude", "longitude");

-- AddForeignKey
ALTER TABLE "ListingPhoto" ADD CONSTRAINT "ListingPhoto_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingAmenity" ADD CONSTRAINT "ListingAmenity_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
