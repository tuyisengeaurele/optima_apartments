import { Suspense } from "react";
import { SearchFiltersForm } from "./search/search-filters-form";
import { FeaturedListings } from "./featured-listings";

export default function Home() {
  return (
    <main>
      <section className="flex flex-col items-center gap-4 px-6 py-24 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-stone">Kigali rentals</p>
        <h1 className="max-w-2xl font-display text-4xl text-bistre sm:text-5xl">
          Find your next home in Kigali
        </h1>
        <p className="max-w-md text-stone">
          Browse verified apartments and houses across Kigali, filter by neighborhood, price, and
          amenities.
        </p>
        <div className="mt-4 w-full max-w-3xl rounded-2xl border border-bistre/10 bg-ivory p-4 shadow-sm">
          <Suspense>
            <SearchFiltersForm />
          </Suspense>
        </div>
      </section>
      <Suspense>
        <FeaturedListings />
      </Suspense>
    </main>
  );
}
