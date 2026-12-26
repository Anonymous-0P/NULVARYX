import type { Metadata } from "next";
import { cookies } from "next/headers";
import "@fontsource-variable/geist";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { Shell } from "@/components/shell";

export const metadata: Metadata = {
  title: {
    default: "NULVARYX — From Zero. Beyond Limits.",
    template: "%s · NULVARYX",
  },
  description:
    "Learn cybersecurity through guided paths, interactive networking lessons and practical exercises.",
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const light = (await cookies()).get("nx_theme")?.value === "light";
  return (
    <html lang="en" data-theme={light ? "light" : "dark"}>
      <body>
        <Shell light={light}>{children}</Shell>
      </body>
    </html>
  );
}
