"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Expand, Minus, Plus, RotateCcw } from "lucide-react";
import type { Object3D } from "three";

interface Props {
  url: string;
  mime: string;
  fileName: string;
  posterUrl?: string | null;
  color?: string;
  autoRotate?: boolean;
  alt: string;
}

const EXPLODE_STEP = 10;
const EXPLODE_MAX = 100;
/** At 100 % each part moves 1.2× its distance from the assembly centre. */
const EXPLODE_SCALE = 1.2;

function isStl(mime: string, name: string) {
  return mime === "model/stl" || /\.stl$/i.test(name);
}

/** The handle the viewer gives its controls once a model has loaded. */
interface ViewerApi {
  parts: number;
  setExplode: (fraction: number) => void;
}

/**
 * One three.js viewer for GLB and STL. GLB assemblies whose parts are separate objects get an
 * exploded view: a slider plus − / + buttons push each part away from the assembly centre.
 */
export function ModelViewer(props: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [api, setApi] = useState<ViewerApi | null>(null);
  const [explode, setExplodeValue] = useState(0);

  const setExplode = (v: number) => {
    const next = Math.max(0, Math.min(EXPLODE_MAX, v));
    setExplodeValue(next);
    api?.setExplode(next / EXPLODE_MAX);
  };

  const fullscreen = () => {
    const el = frame.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => setError("Full screen is not available in this browser."));
  };

  const onReady = useCallback((a: ViewerApi) => setApi(a), []);
  const reset = () => { setError(null); setApi(null); setExplodeValue(0); setResetKey((k) => k + 1); };
  const canExplode = !!api && api.parts > 1;

  return (
    <div ref={frame} className="pf-card relative" style={{ aspectRatio: "16 / 10", background: "var(--pf-card)" }}
      data-model-loaded={api ? "true" : "false"} data-model-parts={api?.parts ?? 0}>
      {error ? (
        <Fallback posterUrl={props.posterUrl} message={error} />
      ) : (
        <ThreeCanvas key={resetKey} {...props} stl={isStl(props.mime, props.fileName)} onError={setError} onReady={onReady} />
      )}
      {!api && !error ? <p className="pf-muted pointer-events-none absolute inset-0 flex items-center justify-center text-sm">Loading 3D model…</p> : null}
      <div className="absolute right-2 top-2 flex gap-1.5">
        <button type="button" onClick={reset} className="pf-chip" aria-label="Reset view" title="Reset view"><RotateCcw size={14} /> Reset</button>
        <button type="button" onClick={fullscreen} className="pf-chip" aria-label="Full screen" title="Full screen"><Expand size={14} /> Full screen</button>
      </div>
      {canExplode ? (
        <div className="pf-chip absolute bottom-2 right-2 flex items-center gap-2 !px-2 !py-1" role="group" aria-label="Exploded view">
          <span className="text-[11px] font-medium">Explode</span>
          <button type="button" onClick={() => setExplode(explode - EXPLODE_STEP)} disabled={explode <= 0} aria-label="Bring parts together" title="Bring parts together"><Minus size={14} /></button>
          <input type="range" min={0} max={EXPLODE_MAX} step={1} value={explode} onChange={(e) => setExplode(Number(e.target.value))}
            aria-label={`Exploded view, ${explode} percent`} className="w-24 accent-[var(--pf-accent)] sm:w-32" />
          <button type="button" onClick={() => setExplode(explode + EXPLODE_STEP)} disabled={explode >= EXPLODE_MAX} aria-label="Pull parts apart" title="Pull parts apart"><Plus size={14} /></button>
        </div>
      ) : null}
      <p className="pf-muted pf-mono pointer-events-none absolute bottom-2 left-3 text-[11px]">
        drag to rotate · scroll or pinch to zoom{api && api.parts <= 1 && !isStl(props.mime, props.fileName) ? " · single-part model" : ""}
      </p>
    </div>
  );
}

function Fallback({ posterUrl, message }: { posterUrl?: string | null; message: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
      {/* A signed storage URL, which next/image is not set up for. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {posterUrl ? <img src={posterUrl} alt="" className="max-h-[70%] object-contain" /> : null}
      <p className="pf-muted text-sm">{message}</p>
    </div>
  );
}

/**
 * Picks the objects that move apart: walk down from the root while there is a single child (CAD exports
 * wrap assemblies in one or more empty nodes), then take that node's children. If that yields one part,
 * fall back to the individual meshes.
 */
function findParts(root: Object3D): Object3D[] {
  let node = root;
  while (node.children.length === 1 && !(node.children[0] as { isMesh?: boolean }).isMesh) node = node.children[0];
  const level = node.children.length === 1 ? [node.children[0]] : node.children;
  if (level.length > 1) return level;
  const meshes: Object3D[] = [];
  root.traverse((o) => { if ((o as { isMesh?: boolean }).isMesh) meshes.push(o); });
  return meshes;
}

function ThreeCanvas({ url, color, autoRotate, stl, onError, onReady }: Props & { stl: boolean; onError: (m: string) => void; onReady: (a: ViewerApi) => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
        if (disposed) return;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(el.clientWidth, el.clientHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        el.appendChild(renderer.domElement);
        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTex;
        const camera = new THREE.PerspectiveCamera(40, el.clientWidth / el.clientHeight, 0.01, 10000);
        const dir = new THREE.DirectionalLight(0xffffff, 1.2);
        dir.position.set(1, 2, 1.5);
        scene.add(dir, new THREE.HemisphereLight(0xffffff, 0x445566, 0.6));

        const res = await fetch(url);
        if (!res.ok) throw new Error(String(res.status));
        const buffer = await res.arrayBuffer();
        if (disposed) return;

        let model: Object3D;
        if (stl) {
          const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js");
          const geometry = new STLLoader().parse(buffer);
          geometry.computeVertexNormals();
          model = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: color || "#9aa4b2", metalness: 0.35, roughness: 0.45 }));
          model.rotation.x = -Math.PI / 2;
        } else {
          const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
          const { DRACOLoader } = await import("three/examples/jsm/loaders/DRACOLoader.js");
          const { MeshoptDecoder } = await import("three/examples/jsm/libs/meshopt_decoder.module.js");
          const draco = new DRACOLoader().setDecoderPath("/draco/");
          const loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
          const gltf = await loader.parseAsync(buffer, "");
          draco.dispose();
          model = gltf.scene;
        }
        // Centre the model at the origin.
        const wrapper = new THREE.Group();
        wrapper.add(model);
        scene.add(wrapper);
        wrapper.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(wrapper);
        const centre = box.getCenter(new THREE.Vector3());
        model.position.sub(centre);
        wrapper.updateMatrixWorld(true);
        const size = box.getSize(new THREE.Vector3()).length() || 1;

        // Exploded view: each part's direction from the assembly centre, converted to its parent's frame.
        const parts = stl ? [] : findParts(model);
        const moves = parts.map((p) => {
          const c = new THREE.Box3().setFromObject(p).getCenter(new THREE.Vector3());
          const worldDelta = c.multiplyScalar(EXPLODE_SCALE); // the assembly centre is now the origin
          const toLocal = new THREE.Matrix3().setFromMatrix4(p.parent!.matrixWorld.clone().invert());
          return { part: p, home: p.position.clone(), delta: worldDelta.applyMatrix3(toLocal) };
        });

        camera.position.set(size * 0.75, size * 0.55, size * 1.0);
        camera.near = size / 1000;
        camera.far = size * 100;
        camera.updateProjectionMatrix();
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.autoRotate = !!autoRotate;
        controls.autoRotateSpeed = 1.2;

        // Draw on demand: a per-frame loop starves other canvases on the page (PDF previews went blank).
        let frameId = 0;
        let visible = true;
        let activeUntil = 0;
        const draw = () => renderer.render(scene, camera);
        const tick = () => {
          frameId = 0;
          const moving = controls.update();
          draw();
          // controls.update() fires "change", whose wake() may already have queued the next frame.
          // Queue at most one frame, or the number of frames doubles every tick and the page freezes.
          if (!frameId && visible && (controls.autoRotate || moving || performance.now() < activeUntil)) frameId = requestAnimationFrame(tick);
        };
        const wake = (ms = 1200) => { activeUntil = Math.max(activeUntil, performance.now() + ms); if (!frameId && visible) frameId = requestAnimationFrame(tick); };
        controls.addEventListener("start", () => wake(60000));
        controls.addEventListener("end", () => { activeUntil = performance.now() + 1200; });
        controls.addEventListener("change", () => wake());
        const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });
        io.observe(el);
        const ro = new ResizeObserver(() => {
          renderer.setSize(el.clientWidth, el.clientHeight);
          camera.aspect = el.clientWidth / el.clientHeight;
          camera.updateProjectionMatrix();
          wake(200);
        });
        ro.observe(el);
        draw();
        wake();

        // How much bigger the fully exploded assembly is, so the camera can back off in proportion and
        // keep every part in frame. Measured once by applying the full explosion and undoing it.
        const apply = (t: number) => { for (const m of moves) m.part.position.copy(m.home).addScaledVector(m.delta, t); wrapper.updateMatrixWorld(true); };
        let growth = 1;
        if (moves.length > 1) {
          apply(1);
          growth = Math.max(1, (new THREE.Box3().setFromObject(wrapper).getSize(new THREE.Vector3()).length() || size) / size);
          apply(0);
        }
        let zoomFactor = 1;

        onReady({
          parts: stl ? 1 : moves.length,
          setExplode: (t) => {
            apply(t);
            // Scale the camera's distance from its target relative to the current one, so a visitor's own zoom is kept.
            const next = 1 + (growth - 1) * t;
            camera.position.sub(controls.target).multiplyScalar(next / zoomFactor).add(controls.target);
            zoomFactor = next;
            wake(300);
          },
        });

        cleanup = () => {
          if (frameId) cancelAnimationFrame(frameId);
          io.disconnect(); ro.disconnect(); controls.dispose();
          scene.traverse((o) => {
            const mesh = o as { geometry?: { dispose: () => void }; material?: { dispose: () => void } | { dispose: () => void }[] };
            mesh.geometry?.dispose();
            (Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []).forEach((m) => m.dispose());
          });
          envTex.dispose(); pmrem.dispose(); renderer.dispose();
          renderer.domElement.remove();
        };
        if (disposed) cleanup();
      } catch {
        if (!disposed) onError(stl
          ? "This STL could not be displayed. The file may be damaged, or WebGL is unavailable."
          : "This model could not be displayed. The file may be damaged, not a valid GLB, or WebGL is unavailable.");
      }
    })();
    return () => { disposed = true; cleanup(); };
  }, [url, color, autoRotate, stl, onError, onReady]);
  return <div ref={host} className="h-full w-full" style={{ touchAction: "pan-y" }} aria-label="Interactive 3D model" role="img" />;
}
