/**
 * The water in the round window. One small canvas: a body of water with a real surface that is seen a little from above,
 * and that swings when the rocket leans, sinks while it sprays, and bubbles while it fills.
 */
import { img } from "../img.ts";

type Bubble = { x: number; y: number; r: number; v: number };

export type TankInput = { level: number; bank: number; spraying: boolean; filling: boolean; awake: boolean };

export function createTank(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!;
  let size = 0, shown = 0, tilt = 0, tiltV = 0, wave = 0, time = 0, last = -1, skip = false;
  let body: CanvasGradient, back: CanvasGradient, edge: CanvasGradient, skin: CanvasGradient, glowUp: CanvasGradient, deep: CanvasGradient;
  const net = new Image();
  net.src = img("caustic");
  const bubbles: Bubble[] = Array.from({ length: 14 }, (_, i) => ({ x: ((i * 37) % 17) / 14 - .6, y: 9, r: .012 + (i % 5) * .006, v: .5 + (i % 4) * .16 }));

  function resize(px: number) {
    if (px === size || px < 8) return;
    size = canvas.width = canvas.height = px;
    // The unit circle, so that everything below is written in shares of the window's radius.
    g.setTransform(px / 2, 0, 0, px / 2, px / 2, px / 2);
    back = g.createRadialGradient(-.25, -.45, .1, 0, 0, 1.05);
    back.addColorStop(0, "#1d3f55"); back.addColorStop(.55, "#0d2233"); back.addColorStop(1, "#040a12");
    body = g.createLinearGradient(0, -1, 0, 1);
    body.addColorStop(0, "#2fb4e6"); body.addColorStop(.5, "#1583cc"); body.addColorStop(1, "#0c57a4");
    edge = g.createRadialGradient(-.12, -.16, .45, 0, 0, 1);
    edge.addColorStop(0, "rgba(3,14,40,0)"); edge.addColorStop(.74, "rgba(3,14,40,.12)"); edge.addColorStop(1, "rgba(2,8,26,.74)");
    skin = g.createLinearGradient(-1, 0, 1, 0);
    skin.addColorStop(0, "#d9f6ff"); skin.addColorStop(.45, "#7fdcf6"); skin.addColorStop(1, "#2f9fd4");
    glowUp = g.createLinearGradient(0, 0, 0, .7);
    glowUp.addColorStop(0, "rgba(120,235,255,.55)"); glowUp.addColorStop(1, "rgba(60,170,255,0)");
    deep = g.createLinearGradient(0, -.1, 0, 1);
    deep.addColorStop(0, "rgba(6,40,110,0)"); deep.addColorStop(1, "rgba(5,30,92,.80)");
    last = -1;
  }

  function draw() {
    g.clearRect(-1, -1, 2, 2);
    g.save();
    g.beginPath(); g.arc(0, 0, 1, 0, 7); g.clip();
    g.fillStyle = back; g.fillRect(-1, -1, 2, 2);

    // Marks for quarters, engraved in the back wall.
    g.strokeStyle = "rgba(206,236,250,.55)"; g.lineWidth = .035; g.lineCap = "round";
    for (let i = 1; i < 4; i++) {
      const y = .86 - i * .43, x = Math.sqrt(1 - y * y);
      g.beginPath(); g.moveTo(x - .10, y); g.lineTo(x - (i === 2 ? .38 : .27), y); g.stroke();
    }

    const y0 = .88 - shown * 1.62;
    if (shown > .004) {
      const half = Math.sqrt(Math.max(.02, 1 - Math.min(.98, y0 * y0)));
      const amp = wave * .05 + .012;
      const line = (x: number, phase: number) => y0 + x * tilt * .55 + Math.sin(x * 4.2 + time * 3.4 + phase) * amp + Math.sin(x * 7.3 - time * 4.6 + phase * 2) * amp * .5;
      const depth = half * .17;
      // The far edge of the surface first, then the body in front of it.
      g.beginPath();
      for (let i = 0; i <= 40; i++) { const x = -1 + i / 20; const y = line(x, 1.7) * .5 + line(x, 0) * .5 - depth * Math.sqrt(Math.max(0, 1 - (x / half) ** 2)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.lineTo(1, 1); g.lineTo(-1, 1); g.closePath();
      g.fillStyle = skin; g.fill();

      g.beginPath();
      for (let i = 0; i <= 40; i++) { const x = -1 + i / 20; const y = line(x, 0) + depth * .75 * Math.sqrt(Math.max(0, 1 - (x / half) ** 2)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.lineTo(1, 1); g.lineTo(-1, 1); g.closePath();
      g.fillStyle = body; g.fill();
      g.save(); g.clip();
      // Light that the moving surface throws into the water.
      g.globalCompositeOperation = "lighter";
      if (net.complete && net.naturalWidth) {
        // Two nets of light slide over each other. They get wider and weaker with depth.
        for (const [w, vx, alpha] of [[1.5, .055, .50], [2.1, -.04, .36]] as const) {
          const off = ((time * vx) % 1) * w;
          g.globalAlpha = alpha;
          for (let x = -1 - w + off - tilt * .2; x < 1; x += w) g.drawImage(net, x, y0, w, 1.35);
        }
        g.globalAlpha = 1;
      }
      g.fillStyle = glowUp; g.save(); g.translate(0, y0); g.fillRect(-1, 0, 2, .7); g.restore();
      g.globalCompositeOperation = "source-over";
      g.fillStyle = deep; g.fillRect(-1, -1, 2, 2);
      for (const b of bubbles) if (b.y < 1.2 && b.y > y0 + depth) {
        g.fillStyle = "rgba(190,240,255,.30)"; g.beginPath(); g.arc(b.x, b.y, b.r * 1.9, 0, 7); g.fill();
        g.fillStyle = "rgba(235,252,255,.75)"; g.beginPath(); g.arc(b.x - b.r * .5, b.y - b.r * .5, b.r * .7, 0, 7); g.fill();
      }
      g.restore();
      // A bright rim where water touches the glass.
      g.beginPath();
      for (let i = 0; i <= 40; i++) { const x = -half + (i / 20) * half; const y = line(x, 0) + depth * .75 * Math.sqrt(Math.max(0, 1 - (x / half) ** 2)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.strokeStyle = "rgba(226,250,255,.80)"; g.lineWidth = .028; g.stroke();
    }
    g.fillStyle = edge; g.fillRect(-1, -1, 2, 2);
    g.restore();
  }

  return {
    resize,
    /** Draws only when something moves enough to be seen. */
    step(dt: number, { level, bank, spraying, filling, awake }: TankInput) {
      time += dt;
      shown += (level - shown) * Math.min(1, dt * 14);
      const pull = -bank * .55;
      tiltV += ((pull - tilt) * 60 - tiltV * 5) * dt;
      tilt += tiltV * dt;
      const stir = Math.min(1, (spraying ? .8 : 0) + (filling ? .6 : 0) + Math.abs(tiltV) * .5);
      wave += (stir - wave) * Math.min(1, dt * (stir > wave ? 9 : 1.6));
      for (const b of bubbles) {
        b.y -= b.v * dt;
        if (b.y < .88 - shown * 1.62 && filling) { b.y = 1 + Math.random() * .3; b.x = (Math.random() - .5) * 1.1; }
      }
      // In calm water every third frame is enough.
      skip = !skip;
      if (!awake && wave < .08 && skip && Math.abs(shown - last) < .002) return;
      last = shown;
      draw();
    },
    jump(level: number) { shown = level; last = -1; },
  };
}
