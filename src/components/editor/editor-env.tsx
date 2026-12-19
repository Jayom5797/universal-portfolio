"use client";

import { createContext, useContext } from "react";
import type { AssetKind } from "@/blocks/definitions";
import type { AssetRef } from "@/lib/schema";

export interface EditorEnv {
  canUpload: boolean;
  onUploaded?: (ref: AssetRef, kind: AssetKind) => Promise<void> | void;
}

const Ctx = createContext<EditorEnv>({ canUpload: false });
export const EditorEnvProvider = Ctx.Provider;
export const useEditorEnv = () => useContext(Ctx);
