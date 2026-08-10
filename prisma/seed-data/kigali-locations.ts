export interface SectorSeed {
  name: string;
  latitude: number;
  longitude: number;
}

export interface DistrictSeed {
  name: string;
  sectors: SectorSeed[];
}

// Coordinates are approximate sector-center points, good enough for map
// pins and "near me" sorting at this scale, not survey-grade precision.
export const KIGALI_PROVINCE = "Kigali City";

export const KIGALI_DISTRICTS: DistrictSeed[] = [
  {
    name: "Gasabo",
    sectors: [
      { name: "Kimironko", latitude: -1.9436, longitude: 30.1103 },
      { name: "Kacyiru", latitude: -1.9467, longitude: 30.0906 },
      { name: "Kimihurura", latitude: -1.95, longitude: 30.0961 },
      { name: "Remera", latitude: -1.9578, longitude: 30.1147 },
      { name: "Gisozi", latitude: -1.928, longitude: 30.073 },
      { name: "Kinyinya", latitude: -1.925, longitude: 30.105 },
      { name: "Ndera", latitude: -1.91, longitude: 30.145 },
      { name: "Jabana", latitude: -1.895, longitude: 30.05 },
    ],
  },
  {
    name: "Kicukiro",
    sectors: [
      { name: "Kicukiro", latitude: -1.9855, longitude: 30.094 },
      { name: "Niboye", latitude: -1.97, longitude: 30.108 },
      { name: "Gikondo", latitude: -1.974, longitude: 30.085 },
      { name: "Kagarama", latitude: -1.965, longitude: 30.115 },
      { name: "Kanombe", latitude: -1.965, longitude: 30.139 },
      { name: "Gatenga", latitude: -1.98, longitude: 30.07 },
    ],
  },
  {
    name: "Nyarugenge",
    sectors: [
      { name: "Nyarugenge", latitude: -1.9536, longitude: 30.0605 },
      { name: "Nyamirambo", latitude: -1.972, longitude: 30.043 },
      { name: "Muhima", latitude: -1.944, longitude: 30.054 },
      { name: "Kimisagara", latitude: -1.944, longitude: 30.043 },
      { name: "Nyakabanda", latitude: -1.964, longitude: 30.043 },
      { name: "Gitega", latitude: -1.955, longitude: 30.053 },
    ],
  },
];
