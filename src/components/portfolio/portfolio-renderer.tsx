"use client";

import Link from "next/link";

import { AssetProvider, type AssetResolver, staticResolver } from "@/components/portfolio/assets";
import { BlockView } from "@/components/portfolio/blocks";
import { BlockBoundary } from "@/components/portfolio/block-boundary";
import { hasItems } from "@/lib/ai/completeness";
import type { PortfolioDoc } from "@/lib/schema";
import { themeStyle } from "@/lib/themes";

interface Props {
  doc: PortfolioDoc;
  resolver?: AssetResolver;
  signedUrls?: Record<string, string>;
  device?: "desktop" | "mobile";
  /** Shown in the footer of public pages. */
  footer?: boolean;
  /** Public pages hide facets with nothing in them; the editor preview shows them so you know what to fill. */
  hideEmpty?: boolean;
}

/** The one renderer for a portfolio. The editor preview and the public page both use it. */
export function PortfolioRenderer({ doc, resolver, signedUrls, device = "desktop", footer, hideEmpty }: Props) {
  const resolve = resolver ?? staticResolver(signedUrls);
  return (
    <AssetProvider value={resolve}>
      <div className="pf" data-theme={doc.theme.id} data-mode={doc.theme.mode} data-device={device} style={themeStyle(doc.theme)}>
        {doc.isDemo ? <div className="pf-banner" role="note">Demo Prism Profile: the person and the content below are fictional sample data.</div> : null}
        <main>
          {doc.blocks.filter((b) => b.visible && (!hideEmpty || b.type === "hero" || b.type === "contact" || hasItems(b))).map((b) => (
            <BlockBoundary key={b.id} label={b.title || b.type} resetKey={JSON.stringify(b.data)}>
              <BlockView block={b} profile={doc.profile} />
            </BlockBoundary>
          ))}
        </main>
        {footer ? (
          <footer className="pf-section">
            <div className="pf-container pf-muted flex flex-wrap justify-between gap-2 text-xs">
              <span>© {new Date().getFullYear()} {doc.profile.name}</span>
              <Link href="/" className="pf-link">Made with Prism</Link>
            </div>
          </footer>
        ) : null}
      </div>
    </AssetProvider>
  );
}
