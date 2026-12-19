"use client";

import { createContext, useContext } from "react";
import type { AssetRef } from "@/lib/schema";

/** Turns an asset reference into a URL the browser can load. Bundled samples are static; uploads need signed URLs. */
export type AssetResolver = (ref: AssetRef | null | undefined) => string | null;

export function staticResolver(signed: Record<string, string> = {}): AssetResolver {
  return (ref) => {
    if (!ref?.key) return null;
    if (ref.key.startsWith("samples/")) return `/${ref.key}`;
    return signed[ref.key] ?? null;
  };
}

const Ctx = createContext<AssetResolver>(staticResolver());
export const AssetProvider = Ctx.Provider;
export const useAsset = () => useContext(Ctx);
