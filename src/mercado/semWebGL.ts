import * as T from "three";

// A câmera ortográfica mantém a profundidade e as coordenadas da textura lineares.
// Reutiliza a geometria mundial e o teste de clique da cena mesmo sem WebGL 2.
type Peça = { o: T.Object3D; g: T.BufferGeometry; color: number };
type Textura = { w: number; h: number; bytes: Uint8ClampedArray };
type Face = {
  a: number;
  b: number;
  c: number;
  cor: number;
  escura: number;
  mapa: Textura | null;
};
const lado = 896;
const principal = new T.Vector3(-5, 13, 9).normalize();
const recorte = new T.Vector3(6, 8, -10).normalize();
const pack = (r: number, g: number, b: number) =>
  0xff000000 |
  (Math.min(255, b) << 16) |
  (Math.min(255, g) << 8) |
  Math.min(255, r);
function luz(c: T.Color, n: T.Vector3, sol: boolean) {
  const k = sol ? Math.max(0, n.dot(principal)) : 0,
    r = Math.max(0, n.dot(recorte));
  const ambiente = 0.5 + 0.26 * n.y;
  return pack(
    c.r * 255 * Math.sqrt(ambiente + 0.86 * k + 0.25 * r),
    c.g * 255 * Math.sqrt(ambiente + 0.74 * k + 0.47 * r),
    c.b * 255 * Math.sqrt(ambiente + 0.55 * k + 0.83 * r),
  );
}
export function software(
  canvas: HTMLCanvasElement,
  scene: T.Scene,
  parts: Peça[],
  glows: Map<number, T.Mesh>,
) {
  const ctx = canvas.getContext("2d")!;
  const coords: number[] = [],
    faces: Face[] = [],
    texturas = new Map<T.Texture, Textura>();
  const right = new T.Vector3()
    .crossVectors(new T.Vector3(0, 1, 0), principal)
    .normalize();
  const up = new T.Vector3().crossVectors(principal, right);
  const shadow = new Float32Array(lado * lado).fill(-Infinity);
  const unit = lado / 22;
  function add(
    g: T.BufferGeometry,
    m: T.Matrix4,
    color: number,
    t?: T.Texture,
  ) {
    const xyz = g.getAttribute("position"),
      uv = g.getAttribute("uv"),
      index = g.index,
      offset = coords.length;
    const base = new T.Color(color).convertLinearToSRGB();
    if (t && !texturas.has(t)) {
      const c = t.image as HTMLCanvasElement;
      const bytes = c
        .getContext("2d")!
        .getImageData(0, 0, c.width, c.height).data;
      texturas.set(t, { w: c.width, h: c.height, bytes });
    }
    const mapa = t ? texturas.get(t)! : null;
    const a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3();
    for (let i = 0; i < xyz.count; i++) {
      a.fromBufferAttribute(xyz, i).applyMatrix4(m);
      coords.push(
        a.x,
        a.y,
        a.z,
        uv.getX(i),
        1 - uv.getY(i),
        lado / 2 + a.dot(right) * unit,
        lado / 2 - a.dot(up) * unit,
        a.dot(principal),
      );
    }
    const at = (i: number) => offset + 8 * (index ? index.getX(i) : i);
    for (let i = 0; i < (index?.count ?? xyz.count); i += 3) {
      const j = at(i),
        k = at(i + 1),
        l = at(i + 2);
      a.fromArray(coords, j);
      b.fromArray(coords, k);
      c.fromArray(coords, l);
      const n = b.sub(a).cross(c.sub(a)).normalize();
      faces.push({
        a: j,
        b: k,
        c: l,
        cor: luz(base, n, true),
        escura: luz(base, n, false),
        mapa,
      });
    }
  }
  for (const part of parts) add(part.g, part.o.matrixWorld, part.color);
  scene.traverse((o) => {
    if (
      o instanceof T.Mesh &&
      o.geometry instanceof T.PlaneGeometry &&
      o.material.map
    )
      add(o.geometry, o.matrixWorld, 0xffffff, o.material.map);
  });
  const v = new Float32Array(coords),
    screen = new Float32Array(v.length);
  coords.length = 0;
  let frame: ImageData, rgba: Uint32Array, depth: Float32Array;
  const vp = new T.Matrix4();
  function draw(shadowPass: boolean) {
    const w = shadowPass ? lado : frame.width,
      h = shadowPass ? lado : frame.height;
    const zBuf = shadowPass ? shadow : depth,
      src = shadowPass ? v : screen,
      step = shadowPass ? 5 : 0;
    for (const f of faces) {
      const t = f.mapa;
      if (shadowPass && t) continue;
      const a = f.a + step,
        b = f.b + step,
        c = f.c + step;
      const x = src[a],
        y = src[a + 1],
        z = src[a + 2];
      const x1 = src[b] - x,
        x2 = src[c] - x,
        y1 = src[b + 1] - y,
        y2 = src[c + 1] - y;
      const det = x1 * y2 - y1 * x2;
      if (det >= -0.001) continue;
      const l = Math.max(0, Math.ceil(Math.min(x, src[b], src[c]))),
        r = Math.min(w - 1, Math.floor(Math.max(x, src[b], src[c])));
      const top = Math.max(0, Math.ceil(Math.min(y, src[b + 1], src[c + 1]))),
        bottom = Math.min(
          h - 1,
          Math.floor(Math.max(y, src[b + 1], src[c + 1])),
        );
      if (l > r || top > bottom) continue;
      const du = y2 / det,
        dv = -y1 / det,
        uz = src[b + 2] - z,
        vz = src[c + 2] - z;
      for (let py = top; py <= bottom; py++) {
        let u = (l - x) * du - ((py - y) * x2) / det,
          d = (l - x) * dv + ((py - y) * x1) / det;
        let at = py * w + l;
        for (let px = l; px <= r; px++, at++, u += du, d += dv) {
          const q = 1 - u - d;
          if (u < -0.00001 || d < -0.00001 || q < -0.00001) continue;
          const near = z + u * uz + d * vz;
          if (near < zBuf[at] - 0.00001) continue;
          if (shadowPass) {
            zBuf[at] = near;
            continue;
          }
          if (t) {
            const tx = Math.min(
              t.w - 1,
              Math.max(
                0,
                Math.floor((q * v[a + 3] + u * v[b + 3] + d * v[c + 3]) * t.w),
              ),
            );
            const ty = Math.min(
              t.h - 1,
              Math.max(
                0,
                Math.floor((q * v[a + 4] + u * v[b + 4] + d * v[c + 4]) * t.h),
              ),
            );
            const i = (ty * t.w + tx) * 4,
              m = t.bytes,
              alpha = m[i + 3] / 255;
            if (!alpha) continue;
            const p = rgba[at],
              s = 1 - alpha;
            rgba[at] = pack(
              (p & 255) * s + m[i] * alpha,
              ((p >>> 8) & 255) * s + m[i + 1] * alpha,
              ((p >>> 16) & 255) * s + m[i + 2] * alpha,
            );
          } else {
            const sx = Math.round(q * v[a + 5] + u * v[b + 5] + d * v[c + 5]);
            const sy = Math.round(q * v[a + 6] + u * v[b + 6] + d * v[c + 6]);
            const sz = q * v[a + 7] + u * v[b + 7] + d * v[c + 7];
            rgba[at] = shadow[sy * lado + sx] > sz + 0.041 ? f.escura : f.cor;
          }
          zBuf[at] = near;
        }
      }
    }
  }
  draw(true);
  return (cam: T.OrthographicCamera, moving: boolean) => {
    cam.updateMatrixWorld();
    const cw = canvas.clientWidth,
      ch = canvas.clientHeight;
    if (!cw || !ch) return;
    const ratio = Math.min(
      moving ? 0.88 : 2,
      Math.sqrt((moving ? 520000 : 1920000) / (cw * ch)),
    );
    const w = Math.max(1, Math.floor(cw * ratio)),
      h = Math.max(1, Math.floor(ch * ratio));
    if (!frame || frame.width !== w || frame.height !== h) {
      canvas.width = w;
      canvas.height = h;
      frame = ctx.createImageData(w, h);
      rgba = new Uint32Array(frame.data.buffer);
      depth = new Float32Array(w * h);
    }
    rgba.fill(0);
    depth.fill(-Infinity);
    const m = vp.multiplyMatrices(
      cam.projectionMatrix,
      cam.matrixWorldInverse,
    ).elements;
    for (let i = 0; i < v.length; i += 8) {
      const x = v[i],
        y = v[i + 1],
        z = v[i + 2];
      screen[i] = (1 + m[0] * x + m[4] * y + m[8] * z + m[12]) * w * 0.5;
      screen[i + 1] = (1 - m[1] * x - m[5] * y - m[9] * z - m[13]) * h * 0.5;
      screen[i + 2] = -(m[2] * x + m[6] * y + m[10] * z + m[14]) * 60;
    }
    draw(false);
    ctx.putImageData(frame, 0, 0);
    for (const glow of glows.values()) {
      if (!glow.visible) continue;
      const sign =
        cam.position.clone().applyMatrix4(glow.matrixWorld.clone().invert())
          .z >= 0
          ? 1
          : -1;
      ctx.beginPath();
      for (const [x, y] of [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ]) {
        const point = new T.Vector3(x * 2.44, y * 0.64, sign * 0.93)
          .applyMatrix4(glow.matrixWorld)
          .project(cam);
        ctx.lineTo((1 + point.x) * w * 0.5, (1 - point.y) * h * 0.5);
      }
      ctx.closePath();
      ctx.lineWidth = 1.6 * ratio;
      ctx.strokeStyle = "#ffde52";
      ctx.fillStyle = "#ffcf3d39";
      ctx.fill();
      ctx.stroke();
    }
  };
}
