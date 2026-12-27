import type { Metadata } from "next";
import "./globals.css";
import { ChipWorkspaceProvider } from "@/context/ChipWorkspaceContext";
import { Navbar } from "@/components/Navbar";
import { OnboardingTour } from "@/components/OnboardingTour";

export const metadata: Metadata = {
  title: "SiliconForge — Simulator Perancangan Chip, EUV & Benchmark",
  description:
    "Rancang chip komputasi dengan bahasa SiliconHDL atau Verilog-2001, saksikan animasi cetak litografi EUV 13.5nm, dan uji performa di benchmark AI Training, 3D Render, Gaming, Compute & ATE Shmoo Plot.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="cleanroom-bg antialiased">
        <ChipWorkspaceProvider>
          <Navbar />
          <OnboardingTour />
          <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
            {children}
          </main>
        </ChipWorkspaceProvider>
      </body>
    </html>
  );
}
