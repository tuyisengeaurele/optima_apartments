export function formatRwf(amountRwf: number): string {
  return `${new Intl.NumberFormat("en-US").format(amountRwf)} RWF`;
}
