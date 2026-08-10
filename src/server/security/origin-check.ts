export class UntrustedOriginError extends Error {
  constructor() {
    super("Request origin is not trusted");
    this.name = "UntrustedOriginError";
  }
}

export function assertTrustedOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const allowed = process.env.NEXTAUTH_URL;
  if (!origin || origin !== allowed) {
    throw new UntrustedOriginError();
  }
}
