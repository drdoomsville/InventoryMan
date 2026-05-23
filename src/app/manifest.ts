import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "InventoryMan",
    short_name: "Inventory",
    description: "Restaurant inventory tracking",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1e40af",
    start_url: "/stock",
    icons: [
      { src: "/icon", sizes: "192x192", type: "image/png" },
    ],
  };
}
