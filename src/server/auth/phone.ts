export function normalizePhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+250") && digits.length === 13) return digits;
  if (digits.startsWith("250") && digits.length === 12) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 10) return `+250${digits.slice(1)}`;
  throw new Error("Enter a Rwandan phone number, for example 078xxxxxxx or +2507xxxxxxxx");
}
