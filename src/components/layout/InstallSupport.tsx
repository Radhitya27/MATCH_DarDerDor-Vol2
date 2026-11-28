"use client";

import { useEffect } from "react";

export function InstallSupport(): null {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      void navigator.serviceWorker.register("/match-worker.js").catch(() => {
        console.warn("MATCH install support could not start.");
      });
    }
  }, []);
  return null;
}
