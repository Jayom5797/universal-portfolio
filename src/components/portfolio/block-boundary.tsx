"use client";

import { Component, type ReactNode } from "react";

/** Contains a failure to one section, so one broken block cannot take down the editor or a public page. */
export class BlockBoundary extends Component<{ label: string; resetKey: string; children: ReactNode }, { failed: boolean; key: string }> {
  state = { failed: false, key: this.props.resetKey };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: { resetKey: string }, state: { failed: boolean; key: string }) {
    // New content for the block (for example a newly uploaded file) gets a fresh attempt.
    return props.resetKey !== state.key ? { failed: false, key: props.resetKey } : null;
  }

  componentDidCatch(error: unknown) {
    console.error(`Section "${this.props.label}" failed to render`, error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="pf-section" role="alert">
        <div className="pf-container pf-muted text-sm">The “{this.props.label}” section could not be displayed. Other sections are unaffected.</div>
      </section>
    );
  }
}
