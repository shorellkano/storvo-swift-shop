export type RetailPalette = { primaryColor: string; accentColor: string };
export const safeHex = (value: unknown, fallback = "#34443b") =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;

// Darken saturated brand colours just enough for readable white button labels.
export function buttonColor(value: string) {
  const rgb = safeHex(value).slice(1).match(/../g)!.map(x => parseInt(x, 16));
  const luminance = (v: number[]) => v.map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)
    .reduce((sum, x, i) => sum + x * [.2126, .7152, .0722][i], 0);
  while (luminance(rgb) > .183) for (let i = 0; i < 3; i++) rgb[i] = Math.floor(rgb[i] * .94);
  return "#" + rgb.map(x => x.toString(16).padStart(2, "0")).join("");
}

export function paletteFromPixels(data: Uint8ClampedArray): RetailPalette | null {
  const buckets = new Map<number, { r: number; g: number; b: number; n: number; score: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i+1], data[i+2], data[i+3]];
    const max = Math.max(r,g,b), min = Math.min(r,g,b), delta = max-min;
    const light = (max+min)/510;
    if (a < 150 || light > .94 || light < .07 || delta < 20) continue;
    const sat = delta / (255 - Math.abs(max+min-255));
    if (sat < .22) continue;
    let hue = max === r ? ((g-b)/delta+6)%6 : max === g ? (b-r)/delta+2 : (r-g)/delta+4;
    const key = Math.floor((hue*60+15)%360/30);
    const entry = buckets.get(key) || {r:0,g:0,b:0,n:0,score:0};
    entry.r += r; entry.g += g; entry.b += b; entry.n++; entry.score += sat * sat * (1-Math.abs(light-.5));
    buckets.set(key, entry);
  }
  const ranked = [...buckets.entries()].filter(([,x])=>x.n>=3).sort((a,b)=>b[1].score-a[1].score);
  if (!ranked.length) return null;
  const toHex = (x: typeof ranked[number][1]) => "#" + [x.r,x.g,x.b].map(v=>Math.round(v/x.n).toString(16).padStart(2,"0")).join("");
  const primary = ranked[0];
  const accent = ranked.find(([h,x]) => Math.min(Math.abs(h-primary[0]),12-Math.abs(h-primary[0]))>=2 && x.score>=primary[1].score*.035);
  return {primaryColor: buttonColor(toHex(primary[1])), accentColor: accent ? toHex(accent[1]) : toHex(primary[1])};
}

export async function extractRetailPalette(source: string | File): Promise<RetailPalette | null> {
  const local = typeof source !== "string";
  const url = typeof source === "string" ? source : URL.createObjectURL(source);
  try {
    const image = new Image();
    if (!local) image.crossOrigin = "anonymous";
    await new Promise<void>((resolve,reject)=>{
      image.onload=()=>resolve(); image.onerror=()=>reject(new Error("Logo could not be read"));
      image.src=url;
    });
    const canvas=document.createElement("canvas");
    const scale=Math.min(1,160/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const ctx=canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return paletteFromPixels(ctx.getImageData(0,0,canvas.width,canvas.height).data);
  } catch { return null; }
  finally { if (local) URL.revokeObjectURL(url); }
}

export function retailTheme(category: unknown) {
  const value=String(category || "").toLowerCase();
  if (/wig|hair|beauty|jewel|luxury|cosmetic/.test(value)) return "luxe";
  if (/street|sport|apparel|clothing|fashion/.test(value)) return "bold";
  if (/food|wellness|organic|skin|farm/.test(value)) return "organic";
  return "minimal";
}
