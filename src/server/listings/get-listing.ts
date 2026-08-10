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
