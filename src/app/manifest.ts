import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PG Finder",
    short_name: "PG Finder",
    description: "PGs ranked by commute near Bengaluru tech parks",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f7f6",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      // The "PG" badge sits well inside the 80% safe zone, so the same artwork works when Android crops it to a shape.
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
