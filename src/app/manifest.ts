import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MATCH Campus Opportunities",
    short_name: "MATCH",
    description: "Discover campus opportunities and prepare for deadlines.",
    start_url: "/",
    display: "standalone",
    theme_color: "#176b54",
    background_color: "#f1f5f4",
    icons: [
      { src: "/icons/match-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/match-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
