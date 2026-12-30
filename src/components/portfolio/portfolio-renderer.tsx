"use client";

import { Fragment, type ReactNode } from "react";
import Link from "next/link";

import { AssetProvider, type AssetResolver, staticResolver } from "@/components/portfolio/assets";
import { BlockView } from "@/components/portfolio/blocks";
import { BlockBoundary } from "@/components/portfolio/block-boundary";
import { hasItems } from "@/lib/ai/completeness";
import type { Block, PortfolioDoc } from "@/lib/schema";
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
  /** Only the editor sets this: it wraps each section in a frame with a Regenerate button. Public pages leave it out. */
  renderSection?: (block: Block, content: ReactNode) => ReactNode;
}

/** The one renderer for a portfolio. The editor preview and the public page both use it. */
export function PortfolioRenderer({ doc, resolver, signedUrls, device = "desktop", footer, hideEmpty, renderSection }: Props) {
  const resolve = resolver ?? staticResolver(signedUrls);
  return (
    <AssetProvider value={resolve}>
      <div className="pf" data-theme={doc.theme.id} data-mode={doc.theme.mode} data-device={device} style={themeStyle(doc.theme)}>
        {doc.isDemo ? <div className="pf-banner" role="note">Demo Prism Profile: the person and the content below are fictional sample data.</div> : null}
        <main>
          {doc.blocks.filter((b) => b.visible && (!hideEmpty || b.type === "hero" || b.type === "contact" || hasItems(b))).map((b) => {
            // The boundary sits inside the frame, so a section that fails to render keeps its frame and its button.
            const view = (
              <BlockBoundary label={b.title || b.type} resetKey={JSON.stringify(b.data)}>
                <BlockView block={b} profile={doc.profile} theme={doc.theme} />
              </BlockBoundary>
            );
            return <Fragment key={b.id}>{renderSection ? renderSection(b, view) : view}</Fragment>;
          })}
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
