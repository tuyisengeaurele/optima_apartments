import { describe, expect, it } from "vitest";
import { haversineDistanceKm, sortByDistance } from "@/server/listings/geo";

describe("haversineDistanceKm", () => {
  it("returns 0 for the same point", () => {
    const point = { latitude: -1.9536, longitude: 30.0605 };
    expect(haversineDistanceKm(point, point)).toBeCloseTo(0, 5);
  });

  it("returns a plausible distance between two known Kigali points", () => {
    // Nyarugenge sector center to Kimironko sector center, roughly 6-7km apart.
    const a = { latitude: -1.9536, longitude: 30.0605 };
    const b = { latitude: -1.9436, longitude: 30.1103 };
    const distance = haversineDistanceKm(a, b);
    expect(distance).toBeGreaterThan(4);
    expect(distance).toBeLessThan(9);
  });
});

describe("sortByDistance", () => {
  it("sorts items nearest-first and attaches distanceKm", () => {
    const origin = { latitude: -1.9536, longitude: 30.0605 };
    const items = [
      { id: "far", latitude: -1.91, longitude: 30.145 },
      { id: "near", latitude: -1.954, longitude: 30.061 },
    ];
    const sorted = sortByDistance(items, origin);
    expect(sorted.map((i) => i.id)).toEqual(["near", "far"]);
    expect(sorted[0]?.distanceKm).toBeLessThan(sorted[1]?.distanceKm as number);
  });

  it("puts items with no coordinates last", () => {
    const origin = { latitude: -1.9536, longitude: 30.0605 };
    const items = [
      { id: "no-coords", latitude: null, longitude: null },
      { id: "has-coords", latitude: -1.954, longitude: 30.061 },
    ];
    const sorted = sortByDistance(items, origin);
    expect(sorted.map((i) => i.id)).toEqual(["has-coords", "no-coords"]);
  });
});
