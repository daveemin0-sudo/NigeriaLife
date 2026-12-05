/**
 * The phone ringing for a story (who is calling, which story and episode, answer or decline,
 * a ringtone and a buzz), and the end card when an episode is over.
 */

const STYLE = `
#nl-story-call{position:fixed;left:50%;top:max(12px,env(safe-area-inset-top));transform:translateX(-50%);z-index:9500;width:min(360px,calc(100vw - 20px));
  background:linear-gradient(160deg,#0f172a,#1e1b4b);color:#fff;border-radius:22px;padding:14px 14px 12px;box-shadow:0 18px 50px rgba(0,0,0,.55);
  font-family:inherit;display:flex;flex-direction:column;gap:10px;animation:nlCallIn .35s ease-out}
#nl-story-call .who{display:flex;align-items:center;gap:12px}
#nl-story-call .face{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;font-size:30px;background:#312e81;flex:none;animation:nlCallPulse 1.2s infinite}
#nl-story-call .name{font-weight:700;font-size:17px;line-height:1.2}
#nl-story-call .sub{font-size:12.5px;opacity:.75;margin-top:2px}
#nl-story-call .btns{display:flex;gap:10px}
#nl-story-call button{flex:1;border:0;border-radius:14px;padding:11px 8px;font-weight:700;font-size:15px;color:#fff;cursor:pointer;min-height:44px}
#nl-story-call .no{background:#dc2626}#nl-story-call .yes{background:#16a34a}
@keyframes nlCallIn{from{transform:translate(-50%,-30px);opacity:0}to{transform:translate(-50%,0);opacity:1}}
@keyframes nlCallPulse{0%{box-shadow:0 0 0 0 rgba(129,140,248,.7)}70%{box-shadow:0 0 0 14px rgba(129,140,248,0)}100%{box-shadow:0 0 0 0 rgba(129,140,248,0)}}
#nl-story-end{position:fixed;inset:0;z-index:9600;display:grid;place-items:center;background:rgba(2,6,23,.72);animation:nlFade .4s}
#nl-story-end .card{width:min(380px,calc(100vw - 28px));border-radius:24px;padding:22px 20px 18px;color:#fff;text-align:center;
  background:linear-gradient(170deg,#1e1b4b,#0f172a 70%);box-shadow:0 24px 70px rgba(0,0,0,.6);border:1px solid rgba(165,180,252,.25)}
#nl-story-end .icon{font-size:44px}
#nl-story-end .kind{font-size:12px;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin-top:6px}
#nl-story-end .title{font-size:21px;font-weight:800;margin:4px 0 10px}
#nl-story-end .line{font-size:15px;line-height:1.45;opacity:.92}
#nl-story-end .pay{margin-top:12px;font-weight:800;color:#4ade80;font-size:17px}
#nl-story-end .next{margin-top:14px;font-style:italic;color:#a5b4fc}
#nl-story-end button{margin-top:16px;width:100%;border:0;border-radius:14px;padding:12px;font-weight:700;font-size:15px;background:#4f46e5;color:#fff;cursor:pointer;min-height:44px}
@keyframes nlFade{from{opacity:0}to{opacity:1}}
`;

function style(): void {
  if (document.getElementById('nl-story-style')) return;
  const s = document.createElement('style');
  s.id = 'nl-story-style';
  s.textContent = STYLE;
  document.head.appendChild(s);
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** A two-tone ring, quiet, while the call is up */
function ringtone(): () => void {
  let level = 1;
  try { level = parseFloat(localStorage.getItem('nl_sound_level') ?? '1'); } catch { /* default */ }
  if (!(level > 0)) return () => undefined;
  let ctx: AudioContext | null = null;
  try { ctx = new AudioContext(); } catch { return () => undefined; }
  const c = ctx;
  const burst = () => {
    for (const [f, at] of [[880, 0], [660, 0.18], [880, 0.36], [660, 0.54]] as const) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0, c.currentTime + at);
      g.gain.linearRampToValueAtTime(0.06 * level, c.currentTime + at + 0.02);
      g.gain.linearRampToValueAtTime(0, c.currentTime + at + 0.16);
      o.connect(g).connect(c.destination);
      o.start(c.currentTime + at);
      o.stop(c.currentTime + at + 0.17);
    }
    try { navigator.vibrate?.([300, 150, 300]); } catch { /* no buzz */ }
  };
  burst();
  const every = window.setInterval(burst, 2400);
  return () => { window.clearInterval(every); void c.close(); };
}

export function showStoryCall(o: { name: string; avatar: string; sub: string; accept: () => void; decline: () => void }): void {
  style();
  document.getElementById('nl-story-call')?.remove();
  const el = document.createElement('div');
  el.id = 'nl-story-call';
  el.innerHTML = `<div class="who"><div class="face">${esc(o.avatar)}</div><div><div class="name">${esc(o.name)}</div><div class="sub">📞 Calling… · ${esc(o.sub)}</div></div></div>
    <div class="btns"><button class="no" id="nl-story-decline">Decline</button><button class="yes" id="nl-story-accept">Answer</button></div>`;
  document.body.appendChild(el);
  const stop = ringtone();
  // Not answered in 30 s: a missed call (it rings again later)
  const missed = window.setTimeout(() => close(o.decline), 30_000);
  const close = (then: () => void) => {
    window.clearTimeout(missed);
    stop();
    el.remove();
    then();
  };
  el.querySelector('#nl-story-accept')!.addEventListener('click', () => close(o.accept));
  el.querySelector('#nl-story-decline')!.addEventListener('click', () => close(o.decline));
}

export function showStoryEnd(o: { icon: string; kind: string; title: string; line: string; pay: number; next: string; onClose?: () => void }): void {
  style();
  document.getElementById('nl-story-end')?.remove();
  const el = document.createElement('div');
  el.id = 'nl-story-end';
  el.innerHTML = `<div class="card"><div class="icon">${esc(o.icon)}</div><div class="kind">${esc(o.kind)}</div><div class="title">${esc(o.title)}</div>
    <div class="line">${esc(o.line)}</div>${o.pay > 0 ? `<div class="pay">+₦${o.pay.toLocaleString('en-NG')}</div>` : ''}
    <div class="next">${esc(o.next)}</div><button id="nl-story-end-ok">Continue</button></div>`;
  document.body.appendChild(el);
  el.querySelector('#nl-story-end-ok')!.addEventListener('click', () => { el.remove(); o.onClose?.(); });
}
