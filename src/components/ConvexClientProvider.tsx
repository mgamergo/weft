"use client";

import { ConvexProvider, ConvexReactClient, useMutation } from "convex/react";
import { useEffect, useRef } from "react";
import { api } from "../../convex/_generated/api";
import { getTodayStr } from "@/lib/utils";

const CONVEX_URL =
  process.env.NEXT_PUBLIC_CONVEX_URL ||
  "https://flexible-dogfish-471.convex.cloud";

const convex = new ConvexReactClient(CONVEX_URL);

function AutoSeeder() {
  const ensureSeeded = useMutation(api.seed.ensureSeeded);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    ensureSeeded({ todayStr: getTodayStr() }).catch((err) => {
      console.error("Failed to seed Weft workspace:", err);
    });
  }, [ensureSeeded]);

  return null;
}

export function ConvexClientProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ConvexProvider client={convex}>
      <AutoSeeder />
      {children}
    </ConvexProvider>
  );
}
