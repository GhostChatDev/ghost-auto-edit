// Five pictures drawn by code, to try the app without your own. Same numbers, same pictures.
const PLACES = [
  { name: "dawn", sky: ["#2b1a5e", "#f2799a", "#ffd08a"], hills: ["#5d3b7e", "#3a2560", "#1c1238"], sun: [0.66, 0.5] },
  { name: "noon", sky: ["#2a8fd8", "#8fd3f4", "#eafaff"], hills: ["#5fae7f", "#2f7f5c", "#154b3a"], sun: [0.28, 0.22] },
  { name: "dusk", sky: ["#0f1640", "#a13d73", "#ff8f5a"], hills: ["#5b2c5e", "#321a44", "#150d26"], sun: [0.45, 0.58] },
  { name: "sea", sky: ["#0d5c75", "#4fc0c0", "#d9f5e6"], hills: ["#2b8c96", "#146273", "#0a3a4a"], sun: [0.75, 0.3] },
  { name: "night", sky: ["#05071c", "#1a2358", "#4a4f9c"], hills: ["#2a2f6b", "#171b44", "#090b20"], sun: [0.34, 0.26] },
] as const;

export async function examples(): Promise<File[]> {
  const out: File[] = [];
  for (const [n, p] of PLACES.entries()) {
    const w = n % 2 ? 1500 : 1200, h = n % 2 ? 1200 : 1600, c = Object.assign(document.createElement("canvas"), { width: w, height: h }), pen = c.getContext("2d")!;
    const r = (i: number) => { const x = Math.sin((n + 1) * 53.7 + i * 91.3) * 9999; return x - Math.floor(x); };
    const sky = pen.createLinearGradient(0, 0, 0, h * 0.8);
    p.sky.forEach((s, i) => sky.addColorStop(i / 2, s));
    pen.fillStyle = sky; pen.fillRect(0, 0, w, h);
    pen.fillStyle = "#ffffff";
    for (let i = 0; i < 90; i++) { pen.globalAlpha = n === 4 ? 0.3 + r(i) * 0.7 : 0.1; pen.beginPath(); pen.arc(r(i + 200) * w, r(i + 400) * h * 0.55, 1 + r(i + 600) * 3, 0, 7); pen.fill(); }
    pen.globalAlpha = 1; pen.fillStyle = "#fff6df"; pen.shadowColor = "#fff6df"; pen.shadowBlur = 90;
    pen.beginPath(); pen.arc(p.sun[0] * w, p.sun[1] * h, w * 0.07, 0, 7); pen.fill(); pen.shadowBlur = 0;
    p.hills.forEach((colour, k) => {
      const at = (x: number) => h * (0.62 + k * 0.12) + Math.sin(x / (230 - k * 40) + r(k) * 9) * h * 0.05 + Math.sin(x / 71 + r(k + 9) * 9) * h * 0.012;
      pen.fillStyle = colour; pen.beginPath(); pen.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) pen.lineTo(x, at(x));
      pen.lineTo(w, h); pen.fill();
      for (let i = 0; i < 16 + k * 10; i++) { const x = r(i + k * 77) * w, y = at(x) + 6, t = h * (0.016 + k * 0.014) * (0.7 + r(i) * 0.6); pen.beginPath(); pen.moveTo(x - t * 0.45, y); pen.lineTo(x, y - t * 2.4); pen.lineTo(x + t * 0.45, y); pen.fill(); }
    });
    const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.9));
    out.push(new File([blob], `${p.name}.jpg`, { type: "image/jpeg" }));
  }
  return out;
}
