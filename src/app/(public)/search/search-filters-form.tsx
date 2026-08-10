"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const AMENITY_OPTIONS = [
  { value: "PARKING", label: "Parking" },
  { value: "GENERATOR", label: "Generator" },
  { value: "WATER_TANK", label: "Water tank" },
  { value: "BACKUP_WATER", label: "Backup water" },
  { value: "SECURITY_GUARD", label: "Security guard" },
  { value: "FURNISHED", label: "Furnished" },
  { value: "WIFI", label: "WiFi" },
  { value: "BALCONY", label: "Balcony" },
  { value: "GARDEN", label: "Garden" },
  { value: "ELEVATOR", label: "Elevator" },
] as const;

export function SearchFiltersForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);

  function handleSubmit(formData: FormData) {
    const params = new URLSearchParams();
    const minPrice = formData.get("minPrice");
    const maxPrice = formData.get("maxPrice");
    const bedrooms = formData.get("bedrooms");
    const furnished = formData.get("furnished");
    const amenities = formData.getAll("amenities");

    if (minPrice) params.set("minPrice", String(minPrice));
    if (maxPrice) params.set("maxPrice", String(maxPrice));
    if (bedrooms) params.set("bedrooms", String(bedrooms));
    if (furnished) params.set("furnished", "true");
    for (const amenity of amenities) params.append("amenities", String(amenity));

    router.push(`/search?${params.toString()}`);
  }

  function handleNearMe() {
    if (!navigator.geolocation) return;
    setPending(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("lat", String(position.coords.latitude));
        params.set("lng", String(position.coords.longitude));
        setPending(false);
        router.push(`/search?${params.toString()}`);
      },
      () => setPending(false)
    );
  }

  return (
    <form action={handleSubmit} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm text-bistre">
        Min price (RWF)
        <Input name="minPrice" type="number" min={0} className="w-32" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-bistre">
        Max price (RWF)
        <Input name="maxPrice" type="number" min={0} className="w-32" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-bistre">
        Min bedrooms
        <Input name="bedrooms" type="number" min={0} className="w-24" />
      </label>
      <label className="flex items-center gap-2 pb-2 text-sm text-bistre">
        <input type="checkbox" name="furnished" value="true" className="accent-aurelion" />
        Furnished only
      </label>
      <fieldset className="flex flex-wrap gap-2">
        {AMENITY_OPTIONS.map((option) => (
          <label key={option.value} className="flex items-center gap-1 text-xs text-stone">
            <input
              type="checkbox"
              name="amenities"
              value={option.value}
              className="accent-aurelion"
            />
            {option.label}
          </label>
        ))}
      </fieldset>
      <Button type="submit">Search</Button>
      <Button type="button" variant="outline" onClick={handleNearMe} disabled={pending}>
        {pending ? "Locating…" : "Near me"}
      </Button>
    </form>
  );
}
