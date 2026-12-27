import type { Metadata } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { ChipWorkspaceProvider } from "@/context/ChipWorkspaceContext";
import { Navbar } from "@/components/Navbar";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space-grotesk",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "SiliconForge — Simulator Perancangan Chip, EUV & Benchmark",
  description:
    "Rancang chip komputasi dengan bahasa SiliconHDL, saksikan animasi cetak litografi EUV 13.5nm, dan uji performa di benchmark AI Training, 3D Render, Gaming & Compute.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="cleanroom-bg antialiased">
        <ChipWorkspaceProvider>
          <Navbar />
          <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
            {children}
          </main>
        </ChipWorkspaceProvider>
      </body>
    </html>
  );
}
