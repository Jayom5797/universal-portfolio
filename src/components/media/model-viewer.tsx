"use client";

import { useEffect, useRef, useState } from "react";
import { Expand, RotateCcw } from "lucide-react";

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string; alt?: string; poster?: string; "camera-controls"?: boolean; "auto-rotate"?: boolean;
        "shadow-intensity"?: string; exposure?: string; "touch-action"?: string; "interaction-prompt"?: string;
      };
    }
  }
}

interface Props {
  url: string;
  mime: string;
  fileName: string;
  posterUrl?: string | null;
  color?: string;
  autoRotate?: boolean;
  alt: string;
}

function isStl(mime: string, name: string) {
  return mime === "model/stl" || /\.stl$/i.test(name);
}

/** GLB through Google's <model-viewer>; STL through three.js STLLoader with OrbitControls. */
export function ModelViewer(props: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const stl = isStl(props.mime, props.fileName);

  const fullscreen = () => {
    const el = frame.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => setError("Full screen is not available in this browser."));
  };

  return (
    <div ref={frame} className="pf-card relative" style={{ aspectRatio: "16 / 10", background: "var(--pf-card)" }}>
      {error ? (
        <Fallback posterUrl={props.posterUrl} message={error} />
      ) : stl ? (
        <StlCanvas key={resetKey} {...props} onError={setError} />
      ) : (
        <GlbViewer key={resetKey} {...props} onError={setError} />
      )}
      <div className="absolute right-2 top-2 flex gap-1.5">
        <button type="button" onClick={() => { setError(null); setResetKey((k) => k + 1); }} className="pf-chip" aria-label="Reset view" title="Reset view">
          <RotateCcw size={14} /> Reset
        </button>
        <button type="button" onClick={fullscreen} className="pf-chip" aria-label="Full screen" title="Full screen">
          <Expand size={14} /> Full screen
        </button>
      </div>
      <p className="pf-muted pf-mono pointer-events-none absolute bottom-2 left-3 text-[11px]">drag to rotate · scroll or pinch to zoom</p>
    </div>
  );
}

function Fallback({ posterUrl, message }: { posterUrl?: string | null; message: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
      {posterUrl ? <img src={posterUrl} alt="" className="max-h-[70%] object-contain" /> : null}
      <p className="pf-muted text-sm">{message}</p>
    </div>
  );
}

function GlbViewer({ url, alt, posterUrl, autoRotate, onError }: Props & { onError: (m: string) => void }) {
  const [ready, setReady] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    let cancelled = false;
    import("@google/model-viewer").then(() => !cancelled && setReady(true)).catch(() => onError("The 3D viewer could not load in this browser."));
    return () => { cancelled = true; };
  }, [onError]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onErr = () => onError("This model could not be displayed. The file may be damaged or not a valid GLB.");
    el.addEventListener("error", onErr);
    return () => el.removeEventListener("error", onErr);
  }, [ready, onError]);
  if (!ready) return <div className="pf-muted flex h-full items-center justify-center text-sm">Loading 3D viewer…</div>;
  return (
    <model-viewer
      ref={ref}
      src={url}
      alt={alt}
      poster={posterUrl ?? undefined}
      camera-controls
      auto-rotate={autoRotate || undefined}
      shadow-intensity="0.8"
      exposure="1"
      touch-action="pan-y"
      interaction-prompt="none"
    />
  );
}

function StlCanvas({ url, color, autoRotate, onError }: Props & { onError: (m: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      try {
        const THREE = await import("three");
        const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        if (disposed) return;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(el.clientWidth, el.clientHeight);
        el.appendChild(renderer.domElement);
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(40, el.clientWidth / el.clientHeight, 0.1, 10000);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6));
        const dir = new THREE.DirectionalLight(0xffffff, 1.6);
        dir.position.set(1, 2, 1.5);
        scene.add(dir);
        const res = await fetch(url);
        if (!res.ok) throw new Error(String(res.status));
        const geometry = new STLLoader().parse(await res.arrayBuffer());
        geometry.computeVertexNormals();
        geometry.center();
        geometry.computeBoundingSphere();
        const r = geometry.boundingSphere?.radius || 1;
        const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: color || "#9aa4b2", metalness: 0.35, roughness: 0.45 }));
        mesh.rotation.x = -Math.PI / 2;
        scene.add(mesh);
        camera.position.set(r * 1.6, r * 1.2, r * 2.2);
        camera.near = r / 100;
        camera.far = r * 100;
        camera.updateProjectionMatrix();
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.autoRotate = !!autoRotate;
        controls.autoRotateSpeed = 1.2;
        // Draw on demand. A loop that redraws every frame starves other canvases on the page (observed:
        // PDF previews stayed blank next to it), so frames run only while visible and moving.
        let frame = 0;
        let visible = true;
        let activeUntil = 0;
        const draw = () => renderer.render(scene, camera);
        const tick = () => {
          frame = 0;
          const moving = controls.update();
          draw();
          if (visible && (controls.autoRotate || moving || performance.now() < activeUntil)) frame = requestAnimationFrame(tick);
        };
        const wake = (ms = 1200) => { activeUntil = Math.max(activeUntil, performance.now() + ms); if (!frame && visible) frame = requestAnimationFrame(tick); };
        controls.addEventListener("start", () => wake(60000));
        controls.addEventListener("end", () => { activeUntil = performance.now() + 1200; });
        controls.addEventListener("change", () => wake());
        const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });
        io.observe(el);
        draw();
        wake();
        const ro = new ResizeObserver(() => {
          renderer.setSize(el.clientWidth, el.clientHeight);
          camera.aspect = el.clientWidth / el.clientHeight;
          camera.updateProjectionMatrix();
          wake(200);
        });
        ro.observe(el);
        cleanup = () => {
          if (frame) cancelAnimationFrame(frame);
          io.disconnect(); ro.disconnect(); controls.dispose(); geometry.dispose(); renderer.dispose();
          renderer.domElement.remove();
        };
      } catch {
        if (!disposed) onError("This STL could not be displayed. The file may be damaged, or WebGL is unavailable.");
      }
    })();
    return () => { disposed = true; cleanup(); };
  }, [url, color, autoRotate, onError]);
  return <div ref={host} className="h-full w-full" style={{ touchAction: "pan-y" }} />;
}
