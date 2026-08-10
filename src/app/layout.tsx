import type { Metadata } from "next";
import { fraunces, inter, jetbrainsMono } from "./fonts";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Optima Apartments",
  description: "Rental marketplace and payments platform for Rwanda.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ivory font-sans text-bistre">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
