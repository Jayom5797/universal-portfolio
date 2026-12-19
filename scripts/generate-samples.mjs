// Generates the bundled demo files in public/samples: a GLB gear assembly, an STL bracket,
// sample PDFs and SVG illustrations. Everything here is produced by this script, so there are
// no third-party licences to track. Run: node scripts/generate-samples.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";

const out = join(process.cwd(), "public", "samples");
mkdirSync(out, { recursive: true });

// ---------- geometry ----------
function gearShape(teeth, pitchR, toothH, holeR) {
  const s = new THREE.Shape();
  const steps = teeth * 4;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const phase = i % 4;
    const r = phase === 1 || phase === 2 ? pitchR + toothH / 2 : pitchR - toothH / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}
function extrude(shape, depth) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.5, bevelSegments: 1, curveSegments: 24 });
  g.rotateX(-Math.PI / 2);
  return g.toNonIndexed();
}
const ni = (g) => (g.index ? g.toNonIndexed() : g);

const parts = [];
const add = (geometry, material, [x, y, z]) => { geometry.translate(x, y, z); geometry.computeVertexNormals(); parts.push({ geometry, material }); };

const steel = { name: "steel", color: [0.72, 0.74, 0.77, 1], metallic: 0.85, roughness: 0.32 };
const brass = { name: "brass", color: [0.78, 0.6, 0.28, 1], metallic: 0.9, roughness: 0.3 };
const plate = { name: "anodised-plate", color: [0.16, 0.22, 0.3, 1], metallic: 0.4, roughness: 0.55 };

add(ni(new THREE.BoxGeometry(170, 8, 90)), plate, [0, -4, 0]);
add(extrude(gearShape(24, 30, 5, 6), 10), steel, [-32, 12, 0]);
add(extrude(gearShape(14, 17.5, 5, 5), 10), brass, [16, 12, 0]);
add(extrude(gearShape(20, 25, 4.5, 5), 8), steel, [16, 26, 0]);
add(extrude(gearShape(12, 15, 4.5, 4), 8), brass, [56, 26, 0]);
for (const [x, h] of [[-32, 30], [16, 44], [56, 44]]) add(ni(new THREE.CylinderGeometry(4.5, 4.5, h, 32)), steel, [x, h / 2, 0]);
for (const [x, z] of [[-75, -35], [75, -35], [-75, 35], [75, 35]]) add(ni(new THREE.CylinderGeometry(4, 4, 3, 24)), steel, [x, 1.5, z]);

// ---------- GLB writer (glTF 2.0 binary, millimetres scaled to metres) ----------
function writeGlb(items, file) {
  const matIndex = new Map();
  const materials = [];
  const accessors = [], bufferViews = [], meshes = [], nodes = [];
  const chunks = [];
  let offset = 0;
  const pushView = (arr, target) => {
    const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target });
    chunks.push(buf);
    offset += buf.length;
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    return bufferViews.length - 1;
  };
  for (const { geometry, material } of items) {
    geometry.scale(0.001, 0.001, 0.001);
    const pos = geometry.getAttribute("position").array;
    const nor = geometry.getAttribute("normal").array;
    geometry.computeBoundingBox();
    const bb = geometry.boundingBox;
    const pv = pushView(new Float32Array(pos), 34962);
    accessors.push({ bufferView: pv, componentType: 5126, count: pos.length / 3, type: "VEC3", min: bb.min.toArray(), max: bb.max.toArray() });
    const nv = pushView(new Float32Array(nor), 34962);
    accessors.push({ bufferView: nv, componentType: 5126, count: nor.length / 3, type: "VEC3" });
    if (!matIndex.has(material.name)) {
      matIndex.set(material.name, materials.length);
      materials.push({ name: material.name, pbrMetallicRoughness: { baseColorFactor: material.color, metallicFactor: material.metallic, roughnessFactor: material.roughness } });
    }
    meshes.push({ primitives: [{ attributes: { POSITION: accessors.length - 2, NORMAL: accessors.length - 1 }, material: matIndex.get(material.name), mode: 4 }] });
    nodes.push({ mesh: meshes.length - 1 });
  }
  const bin = Buffer.concat(chunks);
  const gltf = { asset: { version: "2.0", generator: "universal-portfolio generate-samples.mjs" }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials, accessors, bufferViews, buffers: [{ byteLength: bin.length }] };
  let json = Buffer.from(JSON.stringify(gltf));
  const jpad = (4 - (json.length % 4)) % 4;
  json = Buffer.concat([json, Buffer.alloc(jpad, 0x20)]);
  const total = 12 + 8 + json.length + 8 + bin.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(total, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  writeFileSync(join(out, file), Buffer.concat([header, jh, json, bh, bin]));
  return total;
}
console.log("gear-assembly.glb", writeGlb(parts, "gear-assembly.glb"), "bytes");

// ---------- STL bracket ----------
const L = new THREE.Shape();
L.moveTo(0, 0); L.lineTo(80, 0); L.lineTo(80, 8); L.lineTo(14, 8); L.quadraticCurveTo(8, 8, 8, 14); L.lineTo(8, 60); L.lineTo(0, 60); L.lineTo(0, 0);
const bracketGeo = new THREE.ExtrudeGeometry(L, { depth: 40, bevelEnabled: false, curveSegments: 12 });
const rib = new THREE.Shape();
rib.moveTo(8, 8); rib.lineTo(50, 8); rib.lineTo(8, 50); rib.lineTo(8, 8);
const ribGeo = new THREE.ExtrudeGeometry(rib, { depth: 5, bevelEnabled: false });
ribGeo.translate(0, 0, 17.5);
const group = new THREE.Group();
group.add(new THREE.Mesh(bracketGeo), new THREE.Mesh(ribGeo));
const stl = new STLExporter().parse(group, { binary: true });
writeFileSync(join(out, "bracket.stl"), Buffer.from(stl.buffer));
console.log("bracket.stl", stl.byteLength, "bytes");

// ---------- PDFs ----------
function pdf(file, title, lines, drawing = false) {
  const esc = (t) => t.replace(/[\\()]/g, (m) => "\\" + m);
  let content = `BT /F1 20 Tf 56 780 Td (${esc(title)}) Tj ET\nBT /F1 10 Tf 56 760 Td (SAMPLE DOCUMENT - generated demo content, not a real project) Tj ET\n`;
  lines.forEach((l, i) => { content += `BT /F1 12 Tf 56 ${720 - i * 20} Td (${esc(l)}) Tj ET\n`; });
  if (drawing) {
    content += "0.2 w 40 40 515 400 re S\n1 w 120 120 260 40 re S 120 160 40 200 re S\n";
    content += "0.5 w 290 130 20 20 re S\n";
    content += "BT /F1 9 Tf 120 100 Td (80.0) Tj ET BT /F1 9 Tf 90 240 Td (60.0) Tj ET BT /F1 9 Tf 420 60 Td (SCALE 1:2   UNITS mm   SHEET 1/1) Tj ET\n";
  }
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}endstream`,
  ];
  let body = "%PDF-1.4\n";
  const offs = [];
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(body)); body += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(body);
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  body += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  writeFileSync(join(out, file), body, "latin1");
}
pdf("drawing-sample.pdf", "Mounting bracket - general arrangement", ["Part: BRKT-01 (sample)", "Material: 6061-T6 aluminium", "Tolerances: ISO 2768-m unless stated"], true);
pdf("plan-sample.pdf", "Courtyard house - ground floor plan", ["Sample plan sheet", "Living, kitchen, courtyard, two bedrooms"], true);
pdf("paper-sample.pdf", "Sample paper: regulatory networks from sparse data", ["Abstract", "This is a placeholder paper generated for the demo.", "Replace it with your own PDF."]);
pdf("lesson-sample.pdf", "Lesson plan: pendulums and timekeeping (Grade 9)", ["Objective: measure g with a simple pendulum", "Materials: string, a nut, a phone stopwatch", "Steps: time 10 swings, repeat for 3 lengths, plot T^2 against L", "Discussion: why does mass not matter?"]);
pdf("report-sample.pdf", "Quarterly report (sample)", ["All figures in this document are fictional demo values.", "Section 1: summary", "Section 2: variance analysis"]);

// ---------- SVG illustrations ----------
const svgs = {
  "avatar-dev.svg": avatar("AM", "#1d4ed8", "#60a5fa"),
  "avatar-mech.svg": avatar("IR", "#c2410c", "#fdba74"),
  "avatar-arch.svg": avatar("KS", "#334155", "#cbd5e1"),
  "avatar-research.svg": avatar("MI", "#6d28d9", "#c4b5fd"),
  "avatar-teach.svg": avatar("RD", "#0f766e", "#5eead4"),
  "avatar-fin.svg": avatar("NK", "#0f766e", "#99f6e4"),
  "avatar-wrap.svg": avatar("ZK", "#1e3a8a", "#bfdbfe"),
  "project-mess.svg": scene("#eef2ff", "#4338ca", bars()),
  "project-lab.svg": scene("#ecfeff", "#0e7490", calendar()),
  "cad-bracket.svg": scene("#f8fafc", "#c2410c", bracketDrawing()),
  "cad-fixture.svg": scene("#f8fafc", "#0f172a", fixture()),
  "cad-section.svg": scene("#f8fafc", "#334155", section()),
  "arch-render-1.svg": scene("#f5f5f4", "#44403c", house()),
  "arch-render-2.svg": scene("#fafaf9", "#57534e", courtyard()),
};
for (const [name, body] of Object.entries(svgs)) writeFileSync(join(out, name), body);
console.log("svg files", Object.keys(svgs).length);

function avatar(initials, a, b) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><text x="200" y="235" font-family="Helvetica,Arial,sans-serif" font-size="140" font-weight="700" fill="#fff" text-anchor="middle">${initials}</text><text x="200" y="370" font-family="Helvetica,Arial,sans-serif" font-size="22" fill="#ffffffcc" text-anchor="middle">DEMO</text></svg>`;
}
function scene(bg, ink, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="${bg}"/><g fill="none" stroke="${ink}" stroke-width="3" stroke-linejoin="round">${inner}</g><text x="24" y="580" font-family="Helvetica,Arial,sans-serif" font-size="16" fill="${ink}" opacity=".6">Sample illustration</text></svg>`;
}
function bars() { return [120, 200, 160, 260, 300, 240].map((h, i) => `<rect x="${140 + i * 90}" y="${480 - h}" width="56" height="${h}" rx="6"/>`).join("") + `<path d="M110 480H720"/>`; }
function calendar() { let s = `<rect x="180" y="110" width="440" height="380" rx="18"/><path d="M180 180H620"/>`; for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) s += `<rect x="${205 + c * 68}" y="${205 + r * 68}" width="48" height="48" rx="8" ${r === 1 && c === 3 ? 'fill="#0e7490" fill-opacity=".25"' : ""}/>`; return s; }
function bracketDrawing() { return `<path d="M200 140V440H560V400H240V140Z"/><path d="M240 400L380 260" stroke-dasharray="10 8"/><circle cx="220" cy="200" r="10"/><circle cx="500" cy="420" r="10"/><path d="M200 480H560M200 470V490M560 470V490" stroke-width="1.5"/><text x="360" y="510" font-size="18" fill="#c2410c" stroke="none" font-family="monospace">80.0</text>`; }
function fixture() { return `<rect x="150" y="150" width="500" height="300" rx="10"/><circle cx="250" cy="300" r="40"/><circle cx="550" cy="300" r="40"/><rect x="350" y="230" width="100" height="140"/><path d="M150 300H650" stroke-dasharray="14 10" stroke-width="1.5"/>`; }
function section() { let s = `<path d="M140 300H660" stroke-dasharray="20 8 4 8" stroke-width="1.5"/><rect x="200" y="230" width="400" height="140"/><rect x="300" y="200" width="200" height="200"/>`; for (let i = 0; i < 12; i++) s += `<path d="M${210 + i * 32} 368L${240 + i * 32} 232" stroke-width="1.2"/>`; return s; }
function house() { return `<path d="M140 470H660M190 470V300L400 170L610 300V470"/><rect x="250" y="340" width="90" height="130"/><rect x="420" y="330" width="130" height="80"/><path d="M420 370H550M485 330V410" stroke-width="1.5"/><path d="M120 470C170 430 200 430 240 470M560 470C600 420 650 420 690 470" stroke-width="2"/>`; }
function courtyard() { let s = `<rect x="160" y="140" width="480" height="340"/><rect x="290" y="240" width="220" height="140" fill="#a3e635" fill-opacity=".2"/>`; for (let i = 0; i < 9; i++) s += `<path d="M${170 + i * 52} 140V200" stroke-width="1.5"/>`; s += `<circle cx="400" cy="310" r="30"/>`; return s; }
