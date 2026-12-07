const ctx = canvas => {
  const g = canvas.getContext("2d");
  g.fillStyle=getComputedStyle(document.body).getPropertyValue("--card").trim() || "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.font = "15px monospace";
  g.lineWidth = 1.5;
  return g;
};
export function geometry(canvas, mesh, model, w, h) {
  const g = ctx(canvas);
  if (mesh) {
    let angle = .35;
    function draw() {
      ctx(canvas);
      const pts = mesh.vertices.map(([x, y, z]) => [x * Math.cos(angle) - z * Math.sin(angle), y * .85 + (x * Math.sin(angle) + z * Math.cos(angle)) * .34]);
      const xs = pts.map(x => x[0]),
        ys = pts.map(x => x[1]),
        xmin = Math.min(...xs),
        ymin = Math.min(...ys),
        scale = Math.min(780 / (Math.max(...xs) - xmin || 1), 275 / (Math.max(...ys) - ymin || 1));
      g.strokeStyle = "#9fd1ef";
      for (const face of mesh.faces) {
        g.beginPath();
        face.forEach((i, j) => {
          const [x, y] = pts[i - 1];
          g[j ? "lineTo" : "moveTo"](60 + (x - xmin) * scale, 325 - (y - ymin) * scale);
        });
        g.closePath();
        g.stroke();
      }
      g.fillStyle = "white";
      g.fillText("OBJ · 拖动旋转", 25, 30);
    }
    draw();
    canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove = e => {
      if (e.buttons) {
        angle += e.movementX * .012;
        draw();
      }
    };
    return;
  }
  const width = model?.model.width_m ?? w,
    height = model?.model.height_m ?? h,
    factor = Math.min(680 / width, 230 / height),
    rw = width * factor,
    rh = height * factor,
    x = (900 - rw) / 2,
    y = (365 - rh) / 2;
  if (model) {
    const gradient = g.createLinearGradient(x, 0, x + rw, 0),
      samples = model.solution.samples.filter(a => a.y_m === 0);
    const lo = Math.min(...samples.map(s => s.temperature_K)),
      hi = Math.max(...samples.map(s => s.temperature_K));
    for (const s of samples) {
      const v = (s.temperature_K - lo) / (hi - lo || 1);
      gradient.addColorStop(s.x_m / width, "hsl(" + (1 - v) * 210 + " 55% 62%)");
    }
    g.fillStyle = gradient;
  } else g.fillStyle = "#446786";
  g.fillRect(x, y, rw, rh);
  g.strokeStyle = "#c2dbeb";
  g.strokeRect(x, y, rw, rh);
  g.fillStyle = getComputedStyle(document.body).getPropertyValue("--text");
  g.fillText(width + " m × " + height + " m", x, y + rh + 28);
  if (model) {
    g.fillText("T / K", 25, 30);
    for (const s of model.solution.samples) {
      const px = x + s.x_m * factor,
        py = y + rh - s.y_m * factor;
      g.beginPath();
      g.arc(px, py, 3, 0, Math.PI * 2);
      g.fill();
      if (s.y_m === 0) g.fillText(s.temperature_K + " K", px - 20, py - 12);
    }
  }
}
export function chart(canvas, rows, ix, iy, headers) {
  const g = ctx(canvas),
    pts = rows.map(r => [r[ix], r[iy]]).filter(p => p.every(Number.isFinite));
  g.fillStyle = getComputedStyle(document.body).getPropertyValue("--text");
  if (!pts.length) {
    g.fillText("所选列没有有效数值对", 35, 45);
    return;
  }
  const xs = pts.map(p => p[0]),
    ys = pts.map(p => p[1]),
    xmin = Math.min(...xs),
    ymin = Math.min(...ys),
    xmax = Math.max(...xs),
    ymax = Math.max(...ys);
  g.strokeStyle = "#7890a4";
  g.strokeRect(85, 35, 755, 210);
  g.fillText(headers[iy] + " / " + ymax, 12, 24);
  g.fillText(String(ymin), 10, 245);
  g.fillText(String(xmin), 80, 269);
  g.fillText(headers[ix] + " / " + xmax, 700, 269);
  g.strokeStyle = "#004ac6";
  g.fillStyle = "#004ac6";
  g.beginPath();
  // Scaling by the largest magnitude keeps the range finite for opposite extreme values.
  const position=(v,lo,hi)=>{if(lo===hi)return .5;const scale=Math.max(Math.abs(lo),Math.abs(hi));return (v/scale-lo/scale)/(hi/scale-lo/scale)};
  for (const [i, [x, y]] of pts.entries()) {
    const a = 85 + 755 * position(x,xmin,xmax),
      b = 245 - 210 * position(y,ymin,ymax);
    g[i ? "lineTo" : "moveTo"](a, b);
    g.fillRect(a - 2, b - 2, 4, 4);
  }
  g.stroke();
}
