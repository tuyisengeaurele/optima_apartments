import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/brand/empty-state";

export default function ComponentShowcasePage() {
  if (process.env.NODE_ENV === "production") {
    return <p className="p-8 text-stone">Not available in production.</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-10 px-4 py-16">
      <section>
        <h2 className="font-display text-xl text-bistre">Buttons</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button>Default</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl text-bistre">Badges</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Badge>Default</Badge>
          <Badge variant="verified">Verified</Badge>
          <Badge variant="destructive">Pending review</Badge>
        </div>
      </section>

      <section>
        <h2 className="font-display text-xl text-bistre">Card</h2>
        <Card className="mt-4 max-w-sm">
          <CardHeader>
            <CardTitle>2 bedroom apartment, Kimironko</CardTitle>
          </CardHeader>
          <CardContent className="font-mono text-sm text-stone">280,000 RWF / month</CardContent>
        </Card>
      </section>

      <section>
        <h2 className="font-display text-xl text-bistre">Skeleton</h2>
        <Skeleton className="mt-4 h-32 w-full max-w-sm" />
      </section>

      <section>
        <h2 className="font-display text-xl text-bistre">Input</h2>
        <Input className="mt-4 max-w-sm" placeholder="Search by neighborhood" />
      </section>

      <section>
        <h2 className="font-display text-xl text-bistre">Empty state</h2>
        <EmptyState
          title="No saved listings yet"
          description="Listings you save will show up here."
        />
      </section>
    </div>
  );
}
