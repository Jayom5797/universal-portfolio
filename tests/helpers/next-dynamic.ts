import { createElement, type ComponentType } from "react";
/**
 * Stands in for next/dynamic in unit tests. Next resolves a dynamic component on the server before it writes the page, so
 * the markup contains it. Outside Next a plain render would show nothing, so this loads the component at once and
 * `settled()` (awaited by tests/helpers/setup.ts before every file's tests) waits until every one is ready.
 */
const pending: Promise<unknown>[] = [];
export default function dynamic<P extends object>(loader: () => Promise<ComponentType<P> | { default: ComponentType<P> }>): ComponentType<P> {
  let Loaded: ComponentType<P> | null = null;
  pending.push(loader().then((m) => { Loaded = "default" in (m as object) ? (m as { default: ComponentType<P> }).default : (m as ComponentType<P>); }));
  const Dynamic = (props: P) => (Loaded ? createElement(Loaded, props) : null);
  return Dynamic;
}
export const settled = () => Promise.all(pending);