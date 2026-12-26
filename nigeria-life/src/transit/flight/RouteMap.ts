import type { Pose } from './FlightPlan';

/** Where the flight is between its two cities, for the map on the screens */
export interface Journey {
  from: string;
  to: string;
  fromCode: string;
  toCode: string;
  fraction: number;
  minutesLeft: number;
  feet: number;
  kmh: number;
}

/** The moving map on a cabin screen (512 by 320): the land and rivers, the way flown, height, speed and time to go */
export function drawRouteMap(canvas: HTMLCanvasElement, j: Journey, pose: Pose): void {
  const g = canvas.getContext('2d')!;
  const W = 512;
  const H = 320;
  const sea = g.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#0c4a6e');
  sea.addColorStop(1, '#082f49');
  g.fillStyle = sea;
  g.fillRect(0, 0, W, H);
  // The land, a few rivers
  g.fillStyle = '#3f6212';
  g.beginPath();
  g.moveTo(0, 250); g.bezierCurveTo(120, 230, 220, 268, 330, 252); g.bezierCurveTo(420, 240, 470, 270, W, 262); g.lineTo(W, 0); g.lineTo(0, 0); g.closePath();
  g.fill();
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(90, 0); g.bezierCurveTo(180, 90, 230, 140, 300, 250); g.stroke();
  g.beginPath(); g.moveTo(W, 70); g.bezierCurveTo(400, 110, 320, 130, 262, 170); g.stroke();
  const ax = 110; const ay = 215; const bx = 400; const by = 95;
  g.setLineDash([8, 8]);
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(250, 110, bx, by); g.stroke();
  g.setLineDash([]);
  const f = j.fraction;
  const px = (1 - f) * (1 - f) * ax + 2 * (1 - f) * f * 250 + f * f * bx;
  const py = (1 - f) * (1 - f) * ay + 2 * (1 - f) * f * 110 + f * f * by;
  g.strokeStyle = '#facc15';
  g.lineWidth = 4;
  g.beginPath();
  for (let k = 0; k <= 20; k++) {
    const u = (f * k) / 20;
    const x = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * 250 + u * u * bx;
    const y = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * 110 + u * u * by;
    if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  for (const [x, y, code] of [[ax, ay, j.fromCode], [bx, by, j.toCode]] as Array<[number, number, string]>) {
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
    g.font = 'bold 20px "Segoe UI", sans-serif';
    g.fillText(code, x + 10, y - 8);
  }
  g.save();
  g.translate(px, py);
  g.rotate(Math.atan2(by - ay, bx - ax));
  g.fillStyle = '#facc15';
  g.beginPath(); g.moveTo(14, 0); g.lineTo(-10, -9); g.lineTo(-5, 0); g.lineTo(-10, 9); g.closePath(); g.fill();
  g.restore();
  // The panel along the bottom
  g.fillStyle = 'rgba(2,6,23,0.85)';
  g.fillRect(0, H - 70, W, 70);
  g.fillStyle = '#e2e8f0';
  g.font = 'bold 17px "Segoe UI", sans-serif';
  const cells = [
    ['Altitude', `${j.feet.toLocaleString()} ft`], ['Ground speed', `${j.kmh} km/h`], ['To ' + j.to, j.minutesLeft > 0 ? `${j.minutesLeft} min` : 'Arrived'],
  ];
  cells.forEach(([label, value], i) => {
    g.fillStyle = '#94a3b8';
    g.font = '14px "Segoe UI", sans-serif';
    g.fillText(label, 16 + i * 168, H - 44);
    g.fillStyle = '#f8fafc';
    g.font = 'bold 20px "Segoe UI", sans-serif';
    g.fillText(value, 16 + i * 168, H - 18);
  });
  g.fillStyle = 'rgba(2,6,23,0.7)';
  g.fillRect(0, 0, W, 34);
  g.fillStyle = pose.seatbelt ? '#fbbf24' : '#4ade80';
  g.font = 'bold 15px "Segoe UI", sans-serif';
  g.fillText(pose.seatbelt ? '⚠ FASTEN SEATBELT' : 'SEATBELT SIGN OFF', 14, 23);
  g.fillStyle = '#e2e8f0';
  g.textAlign = 'right';
  g.fillText(`${j.from} → ${j.to}`, W - 14, 23);
  g.textAlign = 'left';
}
