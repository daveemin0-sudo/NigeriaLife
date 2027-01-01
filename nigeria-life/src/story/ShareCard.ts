/** The card a player sends to their friends: their own picture from the game, their key, what kind of JJC they are */
export interface KeyCard {
  name: string;
  kind: string;
  verdict: string;
  stars: number;
  picture: HTMLCanvasElement | null;
}

const W = 1080;
const H = 1350;

export function drawKeyCard(k: KeyCard): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const font = (size: number, weight = 800) => `${weight} ${size}px "Outfit Variable", "Plus Jakarta Sans Variable", system-ui, sans-serif`;
  g.fillStyle = '#0b120f';
  g.fillRect(0, 0, W, H);
  // The picture, filling the top
  const top = 700;
  if (k.picture && k.picture.width) {
    const scale = Math.max(W / k.picture.width, top / k.picture.height);
    const [w, h] = [k.picture.width * scale, k.picture.height * scale];
    g.save();
    g.beginPath();
    g.rect(0, 0, W, top);
    g.clip();
    g.drawImage(k.picture, (W - w) / 2, (top - h) / 2, w, h);
    g.restore();
  }
  const shade = g.createLinearGradient(0, top - 330, 0, top + 4);
  shade.addColorStop(0, 'rgba(11,18,15,0)');
  shade.addColorStop(1, 'rgba(11,18,15,1)');
  g.fillStyle = shade;
  g.fillRect(0, top - 330, W, 334);
  g.textAlign = 'center';
  g.fillStyle = '#facc15';
  g.font = font(128, 900);
  g.fillText('NINE KEYS', W / 2, top - 6);
  g.fillStyle = '#e7efe9';
  g.font = font(38, 600);
  g.fillText('Nine people. One house in Lagos. One agent.', W / 2, top + 60);
  // Whose card it is
  g.fillStyle = '#14211b';
  round(g, 60, top + 104, W - 120, 380, 40);
  g.fill();
  g.strokeStyle = 'rgba(250,204,21,.55)';
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = '#facc15';
  g.font = font(34, 800);
  g.fillText('KEY No. 9', W / 2, top + 164);
  g.fillStyle = '#ffffff';
  fit(g, k.name, W - 200, 62, font);
  g.fillText(k.name, W / 2, top + 232);
  g.fillStyle = '#4ade80';
  fit(g, k.kind, W - 200, 60, font);
  g.fillText(k.kind, W / 2, top + 312);
  g.font = font(48, 800);
  g.fillStyle = '#facc15';
  g.fillText('★'.repeat(k.stars) + '☆'.repeat(Math.max(0, 3 - k.stars)), W / 2, top + 374);
  g.fillStyle = '#d5dfd8';
  g.font = font(34, 600);
  wrap(g, `“${k.verdict}”`, W / 2, top + 426, W - 210, 42);
  g.fillStyle = '#ffffff';
  g.font = font(40, 800);
  g.fillText('What kind of JJC are you?', W / 2, H - 92);
  g.fillStyle = '#9fb3a7';
  g.font = font(32, 600);
  g.fillText(`Nigeria Life · ${location.host}`, W / 2, H - 44);
  return canvas;
}

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function fit(g: CanvasRenderingContext2D, text: string, wide: number, size: number, font: (s: number, w?: number) => string): void {
  let s = size;
  do g.font = font(s, 900); while (g.measureText(text).width > wide && (s -= 4) > 24);
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, wide: number, line: number): void {
  let row = '';
  for (const word of text.split(' ')) {
    if (row && g.measureText(`${row} ${word}`).width > wide) {
      g.fillText(row, x, y);
      row = word;
      y += line;
    } else row = row ? `${row} ${word}` : word;
  }
  g.fillText(row, x, y);
}

/** Sent through the phone's own share sheet; where there is none, the picture is saved and the words are copied */
export async function shareKeyCard(canvas: HTMLCanvasElement, k: KeyCard): Promise<'shared' | 'saved' | 'closed'> {
  const url = `${location.origin}${location.pathname}`;
  const text = `I'm key No. 9: ${k.kind}. Nine people paid for one house in Lagos, and I'm one of them. What kind of JJC are you?`;
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
  if (blob && navigator.share) {
    const file = new File([blob], 'nine-keys.jpg', { type: 'image/jpeg' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `${text} ${url}` });
      else await navigator.share({ text, url });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'closed';
    }
  }
  if (blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'nine-keys.jpg';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); } catch { /* the picture alone */ }
  return 'saved';
}
