"use client";

import { useEffect, useRef, useState } from "react";
import type { AuthLinkState } from "../auth.types";

/** Reads the token into memory and removes it from the address bar. */
export function useAuthLinkToken(): AuthLinkState {
  const [state, setState] = useState<AuthLinkState>({ status: "loading" });
  const initialized = useRef(false);

  useEffect(() => {
    function readLink() {
      const parameters = new URLSearchParams(window.location.hash.slice(1));
      const tokens = parameters.getAll("token");
      const token = tokens[0];
      if (parameters.has("token")) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
      setState(tokens.length === 1 && token?.trim() ? { status: "ready", token } : { status: "missing" });
    }

    if (!initialized.current) {
      initialized.current = true;
      readLink();
    }
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  return state;
}
