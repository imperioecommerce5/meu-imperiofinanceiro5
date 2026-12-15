import * as T from "three";
import { software } from "./semWebGL";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { type Produto, total, prateleira, situacao } from "./core";

export function epocaGalpao(now=new Date()){
 const d=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const field=k=>Number(d.find(x=>x.type===k).value);
 const day=field("year")*10000+field("month")*100+field("day");
 return day>=20261201&&day<=20261231?"natal":day>=20270101&&day<=20270107?"ano-novo":"normal";
}

// World units are local to a 9-bin warehouse. One shelf = one SKU, not one unit per carton.
export function montar(
  canvas: HTMLCanvasElement,
  produtos: Produto[],
  inicio: number,
  select: (pos: number) => void,
  hover: (pos: number, x: number, y: number) => void,
  epoca = epocaGalpao(),
) {
  const context = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
    depth: true,
  });
  const renderer = context
    ? new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true })
    : null;
  if (renderer) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 120);
  const luz = new T.DirectionalLight(0xffeed4, 2.35);
  luz.position.set(-5, 13, 9);
  luz.castShadow = true;
  Object.assign(luz.shadow.camera, {
    left: -11,
    right: 11,
    top: 10,
    bottom: -10,
    near: 0.5,
    far: 38,
  });
  luz.shadow.camera.updateProjectionMatrix();
  luz.shadow.mapSize.set(2048, 2048);
  luz.shadow.normalBias = 0.022;
  luz.shadow.bias = -0.0002;
  const recorte = new T.DirectionalLight(0x94c6ff, 1.95);
  recorte.position.set(6, 8, -10);
  scene.add(luz, recorte, new T.HemisphereLight(0xe8efff, 0xada9af, 1.7));
  const ink = 0x202b3e,
    steel = 0x42536c,
    gold = 0xffb119,
    dark = 0x151a24;
  const geo = new Map<string, T.BufferGeometry>(),
    resources = new Set<{ dispose: () => void }>();
  const solid = new T.MeshStandardMaterial({
    roughness: 0.78,
    metalness: 0.07,
  });
  resources.add(solid);
  const picks: T.Mesh[] = [],
    highlights = new Map<number, T.Mesh>(),
    centers = new Map<number, T.Vector3>();
  const hitMat = new T.MeshBasicMaterial({ visible: false });
  resources.add(hitMat);
  function geometry(w: number, h: number, d: number, b: number) {
    const key = [w, h, d, b].join("/");
    if (!geo.has(key))
      geo.set(
        key,
        b === -2
          ? new T.CylinderGeometry(0, w, h, 18)
          : b > 0
          ? new RoundedBoxGeometry(w, h, d, 1, b)
          : b < 0
            ? new T.CylinderGeometry(w, w, h, 24)
            : new T.BoxGeometry(w, h, d),
      );
    return geo.get(key)!;
  }
  function group(parent: T.Object3D, x: number, y: number, z: number, ry = 0) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    return g;
  }
  // Batch repeated hardware and parcels by geometry after composing all local transforms.
  const parts: { o: T.Object3D; g: T.BufferGeometry; color: number }[] = [];
  function block(
    parent: T.Object3D,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    b = 0,
  ) {
    const o = group(parent, x, y, z);
    parts.push({ o, g: geometry(w, h, d, b), color });
    return o;
  }
  function tex(
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    resources.add(t);
    const mat = new T.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
    });
    resources.add(mat);
    return mat;
  }
  function sign(
    parent: T.Object3D,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    flat = false,
  ) {
    const g = new T.PlaneGeometry(w, h);
    resources.add(g);
    const m = new T.Mesh(g, material);
    parent.add(m);
    m.position.set(x, y, z);
    if (flat) m.rotation.x = -Math.PI / 2;
    return m;
  }
  const ao = tex(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, "rgba(5,9,19,.7)");
    grad.addColorStop(0.55, "rgba(5,9,19,.39)");
    grad.addColorStop(1, "rgba(5,9,19,0)");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
  const stripe = tex(256, 32, (c) => {
    c.fillStyle = "#20252e";
    c.fillRect(0, 0, 256, 32);
    c.fillStyle = "#ffbe26";
    c.transform(1, 0, -0.65, 1, 0, 0);
    for (let i = 0; i < 300; i += 39) c.fillRect(i, 0, 17, 32);
  });
  const label = tex(192, 112, (c) => {
    c.fillStyle = "#fff8e7";
    c.fillRect(0, 0, 192, 112);
    c.fillStyle = "#413d33";
    c.fillRect(12, 12, 85, 9);
    c.fillRect(12, 29, 50, 5);
    for (let x = 12; x < 181; x += 6) c.fillRect(x, 52, 1 + ((x * 73) % 5), 47);
    c.font = "900 28px Arial";
    c.fillText("↑↑", 125, 36);
  });
  const arr = tex(100, 100, (c) => {
    c.fillStyle = "#e0dfcc";
    c.beginPath();
    c.moveTo(5, 44);
    c.lineTo(50, 0);
    c.lineTo(95, 44);
    c.lineTo(68, 44);
    c.lineTo(68, 100);
    c.lineTo(32, 100);
    c.lineTo(32, 44);
    c.lineTo(5, 44);
    c.fill();
  });
  const floor = group(scene, 0, 0, 0);
block(floor,1910585,0,-.38,0,19.85,.57,11.88,.17),block(floor,6386054,0,-.12,0,19.72,.27,11.77,.1),block(floor,4543336,0,.008,0,19.5,.02,11.56);
for(const zz of[-5.58,5.58])block(floor,0xd5a953,0,.032,zz,18.95,.007,.065);
for(const xx of[-9.58,9.58])block(floor,0xd5a953,xx,.032,0,.065,.007,11.14);
/* Every wall is an inward-facing plane in the same 3D world as the shelves.
   Back-face culling keeps the near walls open when the camera orbits. */
function warehouseWall(loading: boolean,wallsz: number,left: number,back: number,yaw: number){
 const paper=tex(704,224,ctx=>{
 const grad=ctx.createLinearGradient(0,0,0,224);grad.addColorStop(0,"#a49d91");grad.addColorStop(1,"#e3d4be");ctx.fillStyle=grad;ctx.fillRect(0,0,704,224);
 ctx.fillStyle="#334453";for(let x=0;x<704;x+=24)ctx.fillRect(x,0,1,224);
 ctx.fillStyle="#73645a";ctx.fillRect(0,187,704,37);
 ctx.fillStyle="#b39964";ctx.fillRect(0,183,704,2);
 ctx.fillStyle="#978b7d";for(const x of[0,162,352,540,694])ctx.fillRect(x,0,10,224);
 ctx.fillRect(0,0,704,13);
 const windowGradient=ctx.createLinearGradient(0,35,0,110);windowGradient.addColorStop(0,"#819eaa");windowGradient.addColorStop(1,"#435d6e");
 for(const x of (loading?[53,253]:[82,300,519])){
 ctx.fillStyle="#182633";ctx.fillRect(x-5,42,122,59);ctx.fillStyle=windowGradient;ctx.fillRect(x,47,112,49);ctx.fillStyle="#243a49";ctx.fillRect(x+54,47,4,49);ctx.fillRect(x,70,112,3);ctx.fillStyle="#72848b";ctx.fillRect(x+2,48,108,2);
 }
 if(loading){
 ctx.fillStyle="#1b2935";ctx.fillRect(451,35,196,189);ctx.fillStyle="#526474";ctx.fillRect(461,46,176,178);
 for(let y=54;y<223;y+=10){ctx.fillStyle="#344654";ctx.fillRect(461,y,176,1);}
 ctx.fillStyle="#253440";ctx.fillRect(520,24,56,19);ctx.fillStyle="#f1c986";ctx.font="bold 10px system-ui";ctx.textAlign="center";ctx.fillText("EXPEDIÇÃO",548,37);
 }
 });
 const anchor=group(scene,left,2.92,back,yaw);
 sign(anchor,paper,0,0,0,wallsz,6.15);
}
warehouseWall(false,20.35,0,-6.72,0);
warehouseWall(false,20.35,0,6.72,Math.PI);
warehouseWall(false,13.43,-10.17,0,Math.PI/2);
warehouseWall(false,13.43,10.17,0,-Math.PI/2);
  for (let x = -6; x < 7; x += 2)
    block(floor, 0x37475c, x, 0.02, 0, 0.018, 0.004, 8.59);
  for (let z = -3; z < 4; z += 2)
    block(floor, 0x37475c, 0, 0.021, z, 15.18, 0.005, 0.018);
  for (const z of [-4.03, 4.03])
    block(floor, 0xf0ae2a, 0, 0.028, z, 14.56, 0.007, 0.07);
  for (const x of [-7.26, 7.26])
    block(floor, 0xf0ae2a, x, 0.028, 0, 0.07, 0.007, 8.08);
  for (const x of [-5.9, 5.9]) sign(floor, stripe, x, -0.36, 4.485, 2.45, 0.24);
  for (const z of [-2.8, 2.8])
    sign(floor, stripe, 7.79, -0.36, z, 2.45, 0.24).rotation.y = Math.PI / 2;
  for (const x of [-3.55, 5.1]) {
    block(floor, 0xf4b822, x, 0.032, 1.77, 0.085, 0.01, 4.53);
  }
  for (const z of [-0.46, 3.98])
    block(floor, 0xf4b822, 0.8, 0.032, z, 8.75, 0.01, 0.082);
  for (let z = -0.65; z < 4; z += 0.63)
    block(floor, 0xdfe2dd, 6.86, 0.032, z, 0.07, 0.01, 0.33);
  for (const z of [0.5, 2.6])
    sign(floor, arr, 5.99, 0.049, z, 0.65, 0.94, true);
  for (let i = 0; i < 7; i++)
    block(
      floor,
      0xffbf35,
      -3.1 + i * 0.49,
      0.038,
      3.66,
      0.19,
      0.008,
      0.46,
    ).rotation.y = -0.52;
  const cartons = [0xcf874b, 0xd8a162, 0xc78c53, 0xe6b577, 0xb97940, 0xd4a269];
  function carton(
    g: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    num: number,
  ) {
    const color = cartons[num % cartons.length];
    block(g, color, x, y + h / 2, z, w, h, d, 0.026);
    const tape = num % 4 === 0 ? 0xf9c849 : 0xf0ce96;
    block(g, tape, x, y + h * 0.5, z, 0.16 * w, h + 0.009, d + 0.013);
    block(g, 0xad713c, x, y + h + 0.007, z, 0.009, 0.004, d);
    sign(
      g,
      label,
      x + w * 0.23,
      y + h * 0.54,
      z + d / 2 + 0.009,
      0.28 * w,
      0.27 * h,
    );
    sign(
      g,
      label,
      x + w / 2 + 0.01,
      y + h * 0.48,
      z - d * 0.2,
      0.29 * d,
      0.27 * h,
    ).rotation.y = Math.PI / 2;
    for (const dx of [-0.4, -0.33])
      block(
        g,
        0x654831,
        x + dx * w,
        y + 0.19 * h,
        z + d / 2 + 0.006,
        0.023,
        0.1 * h,
        0.009,
      );
    sign(g, ao, x, y + 0.006, z, w * 1.55, d * 1.48, true);
  }
  function rack(n: number, x: number, z: number, ry: number) {
    const r = group(scene, x, 0.04, z, ry);
    sign(r, ao, 0, 0.005, 0, 8.1, 3.5, true);
    for (const side of [-1, 1]) {
      for (const face of [-1, 1]) {
        const a = side * 2.49,
          b = face * 0.81;
        block(r, steel, a, 2.135, b, 0.16, 4.27, 0.18, 0.015);
        block(r, dark, a, 0.089, b, 0.32, 0.17, 0.35, 0.027);
        block(r, gold, a, 0.36, b, 0.217, 0.47, 0.239, 0.025);
        block(r, ink, a, 0.413, b, 0.23, 0.1, 0.25);
        for (let i = 0; i < 10; i++)
          block(r, ink, a, 0.81 + i * 0.361, b + 0.093, 0.062, 0.099, 0.018);
      }
      for (let h = 0; h < 3; h++)
        block(
          r,
          steel,
          side * 2.49,
          0.93 + h * 1.32,
          0,
          0.11,
          0.09,
          1.97,
        ).rotation.x = h % 2 ? 0.664 : -0.664;
      block(r, steel, side * 2.49, 4.15, 0, 0.14, 0.16, 1.69);
    }
    for (let h = 0; h < 4; h++) {
      const y = 0.22 + h * 1.31;
      block(r, 0x344258, 0, y, 0, 4.96, 0.13, 1.56);
      for (const b of [-0.81, 0.81]) {
        block(r, 0xff9f16, 0, y, b, 4.89, 0.16, 0.13, 0.018);
        block(r, 0xffc03b, 0, y + 0.074, b, 4.86, 0.035, 0.135);
      }
      if (h === 3) continue;
      const pos = inicio + n * 3 + h;
      const p = produtos.find((v) => v.pos === pos);
      const status = !p
        ? 0x8395a9
        : !total(p)
          ? 0xff6069
          : situacao(p) === "Repor"
            ? 0xff813a
            : 0x67e7b1;
      const address = tex(192, 48, (c) => {
        c.fillStyle = "#132033";
        c.fillRect(0, 0, 192, 48);
        c.font = "bold 37px Arial";
        c.fillStyle = "#fff";
        c.fillText(prateleira(pos), 16, 38);
        c.fillStyle = "#" + status.toString(16);
        c.fillRect(140, 9, 30, 30);
      });
      sign(r, address, 0, y, 0.889, 0.83, 0.2);
      if (p && total(p) > 0) {
        const count = total(p) <= p.minimo ? 2 : total(p) < 22 ? 3 : 4;
        const w = 4.56 / (count === 2 ? 3 : count);
        for (let j = 0; j < count; j++) {
          const num = n * 11 + h * 7 + j;
          const xx = -2.28 + w * (j + 0.5);
          const hh = 0.83 + (num % 4) * 0.07;
          const split = num % 5 === 0 && count > 2;
          const depth = 1.35 - (num % 3) * 0.1;
          carton(
            r,
            xx,
            y + 0.08,
            0.03,
            w - 0.072,
            split ? 0.47 : hh,
            depth,
            num,
          );
          if (split)
            carton(
              r,
              xx + 0.024,
              y + 0.55,
              0.02,
              w - 0.14,
              0.51,
              depth - 0.1,
              num + 3,
            );
        }
      }
      const hit = new T.Mesh(geometry(4.79, 1.28, 1.69, 0), hitMat);
      hit.position.set(0, y + 0.56, 0);
      hit.userData.pos = pos;
      r.add(hit);
      picks.push(hit);
      const outline = new T.MeshBasicMaterial({
        color: 0xffde54,
        opacity: 0.16,
        transparent: true,
        depthWrite: false,
      });
      resources.add(outline);
      const glow = new T.Mesh(geometry(4.87, 1.29, 1.85, 0.03), outline);
      const edge = new T.EdgesGeometry(geometry(4.88, 1.285, 1.84, 0)),
        gl = new T.LineBasicMaterial({ color: 0xffe55e });
      resources.add(edge);
      resources.add(gl);
      glow.add(new T.LineSegments(edge, gl));
      glow.position.copy(hit.position);
      glow.visible = false;
      r.add(glow);
      highlights.set(pos, glow);
      centers.set(pos, r.localToWorld(new T.Vector3(0, y + 0.7, 0.42)));
    }
    const name = tex(160, 104, (c) => {
      c.fillStyle = "#121a27";
      c.fillRect(0, 0, 160, 104);
      c.strokeStyle = "#ffca36";
      c.lineWidth = 8;
      c.strokeRect(4, 4, 152, 96);
      c.fillStyle = "#ffcf3b";
      c.font = "bold 77px Arial";
      c.textAlign = "center";
      c.fillText(prateleira(inicio + 3 * n)[0], 80, 79);
    });
    const fin = group(r, 0, 4.55, 0);
    block(fin, ink, 0, 0, 0, 1.07, 0.72, 0.1, 0.04);
    sign(fin, name, 0, 0, 0.055, 1.01, 0.65);
    sign(fin, name, 0, 0, -0.055, 1.01, 0.65).rotation.y = Math.PI;
  }
  rack(0, -6.25, .42, Math.PI / 2);
  rack(1, -3.1, -3.52, 0);
  rack(2, 3.06, -3.52, 0);
  // Dock guards, pallet and electric lift truck.
  for (const [x, z] of [
    [-4.17, 3.37],
    [5.84, -1.87],
    [-4.19, -0.79],
    [6.84, -2.01],
  ]) {
    block(floor, dark, x, 0.09, z, 0.45, 0.12, 0.45, 0.045);
    block(floor, gold, x, 0.54, z, 0.12, 0.88, 0.12, -1);
    for (const y of [0.46, 0.76])
      block(floor, ink, x, y, z, 0.124, 0.14, 0.124, -1);
  }
/* Ambiente decorativo; nenhuma das peças abaixo participa da seleção. */
const staging=group(floor,7.27,.04,-.48);
const packingSign=tex(352,90,ctx=>{ctx.fillStyle="#192431";ctx.fillRect(0,0,352,90);ctx.fillStyle="#ffd47c";ctx.fillRect(0,0,352,8);ctx.font="800 34px system-ui";ctx.textAlign="center";ctx.fillText("EMBALAGEM",176,58)});
sign(staging,ao,0,.005,-.14,3.3,1.6,!0);
for(const x of[-1.05,1.05])for(const z of[-.39,.39])block(staging,0x384958,x,.44,z,.09,.88,.09,.015);
block(staging,0x344454,0,.18,0,2.13,.085,.76,.022);
block(staging,0xA27550,0,.94,0,2.33,.12,.90,.045);
block(staging,0x575957,0,.999,0,2.17,.018,.78,.012);
block(staging,0xBC8F55,-.67,1.19,-.12,.58,.36,.46,.038);
block(staging,0xE0BA81,-.67,1.375,-.12,.07,.015,.47);
sign(staging,label,-.64,1.24,.117,.21,.14);
block(staging,0x273542,.55,1.04,.095,.66,.07,.41,.025);
block(staging,0xACBAC2,.55,1.086,.095,.55,.035,.33,.021);
const tape=block(staging,0xD8AA63,.14,1.124,-.20,.2,.118,.2,-1);tape.rotation.z=Math.PI/2;
for(const x of[-1.09,1.09])block(staging,0x405164,x,1.29,-.40,.06,.76,.06,.012);
block(staging,0x202c39,0,1.73,-.40,2.2,.29,.065,.045);
sign(staging,packingSign,0,1.73,-.362,2.14,.25);
for(let x=0;x<5;x++)block(floor,0xA78650,4.36+x*.565,.04,2.80,.31,.006,.035);

const decor=group(floor,-6.48,.038,3.83,.28);decor.scale.setScalar(.90);
function placaFesta(lines: string[],x: number,y: number,z: number,width: number,height: number){
 const mat=tex(512,180,ctx=>{
 const fill=ctx.createLinearGradient(0,0,512,180);fill.addColorStop(0,"#22212a");fill.addColorStop(1,"#101822");ctx.fillStyle=fill;ctx.fillRect(0,0,512,180);
 ctx.strokeStyle="#e9ba68";ctx.lineWidth=6;ctx.strokeRect(7,7,498,166);ctx.textAlign="center";
 ctx.fillStyle="#fff0c2";ctx.font="700 24px system-ui";ctx.fillText(lines[0],256,58);
 ctx.fillStyle="#ffd77d";ctx.font="900 68px system-ui";ctx.fillText(lines[1],256,130);
 });
 block(decor,0x201c25,x,y,z-.035,width+.1,height+.08,.06,.032);
 sign(decor,mat,x,y,z+.004,width,height);
}
if(epoca==="natal"){
 sign(decor,ao,0,.007,0,3.4,3.1,!0);
 block(decor,0x7c372e,0,.16,0,.53,.32,.53,-1);
 block(decor,0xc29251,0,.31,0,.56,.07,.56,-1);
 block(decor,0x754e30,0,.51,0,.13,.43,.13,-1);
 const layers=[{y:.96,r:1.01,h:1.18},{y:1.35,r:.87,h:1.12},{y:1.73,r:.71,h:1.01},{y:2.07,r:.57,h:.95},{y:2.40,r:.41,h:.80},{y:2.67,r:.27,h:.67}];
 layers.forEach(({y,r,h},i)=>{
 block(decor,[0x1c553e,0x21684b,0x1a553e,0x287451,0x1f6448,0x317b56][i],0,y,0,r,h,r,-2).rotation.y=i*.26;
 let count=13-i;
 for(let k=0;k<count;k++){
 const a=k*2*Math.PI/count+i*.62, rad=r*(.77+.14*(k%3)/2), py=y-h*.37+(k%3)*.035;
 if(k%4===0)block(decor,0x225f46,Math.cos(a)*r*.78,py+.13,Math.sin(a)*r*.78,.24,.43,.24,-2);
 const gold=k%3!==1, c=gold?[0xffc568,0xffe4a2][k%2]:0xb93439;
 block(decor,c,Math.cos(a)*rad,py,Math.sin(a)*rad,.105-i*.006,.115-i*.006,.105-i*.006,.018).rotation.y=a;
 const aa=a+.17;block(decor,0xffe9a6,Math.cos(aa)*r*.91,py-.04,Math.sin(aa)*r*.91,.045,.045,.045,.009);
 }
 });
 const star=tex(192,192,ctx=>{
 ctx.translate(96,96);ctx.shadowColor="#ffbf52";ctx.shadowBlur=15;ctx.fillStyle="#ffe59b";ctx.strokeStyle="#fff2c8";ctx.lineWidth=4;ctx.beginPath();
 for(let a=0;a<10;a++){let rad=a%2?31:68,ang=-Math.PI/2+a*Math.PI/5;let x=Math.cos(ang)*rad,y=Math.sin(ang)*rad;a?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.fill();ctx.stroke();
 });sign(decor,star,0,3.07,.02,.64,.64);sign(decor,star,0,3.07,-.02,.64,.64).rotation.y=Math.PI;
}else if(epoca==="ano-novo"){
 sign(decor,ao,0,.007,0,3.75,2.4,!0);
 for(const x of[-1.48,1.48]){block(decor,0x3c4551,x,.09,0,.35,.16,.35,.045);block(decor,0xa98242,x,.99,0,.065,1.94,.065,.012);}
 placaFesta(["FELIZ ANO NOVO","2027"],0,1.62,.06,2.85,.98);
 for(let k=0;k<10;k++){const xx=(k-4.5)*.28,y=2.22+.17*Math.cos(k*2.1);block(decor,k%2?0xb5b8bf:0xffd480,xx,y,.11,.066,.09,.042,.01).rotation.z=k*.35}
}

  scene.updateMatrixWorld(true);
  const batches = new Map<T.BufferGeometry, typeof parts>();
  for (const part of parts) {
    if (!batches.has(part.g)) batches.set(part.g, []);
    batches.get(part.g)!.push(part);
  }
  for (const [g, list] of batches) {
    const mesh = new T.InstancedMesh(g, solid, list.length);
    list.forEach((p, i) => {
      mesh.setMatrixAt(i, p.o.matrixWorld);
      mesh.setColorAt(i, new T.Color(p.color));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    resources.add(mesh);
  }
  const paint = renderer ? null : software(canvas, scene, parts, highlights);
  for (const p of parts) p.o.removeFromParent();
  const compact = matchMedia("(max-width: 620px)");
  const pointer = new T.Vector2(),
    ray = new T.Raycaster(),
    home = new T.Vector3(0, compact.matches ? 2.665 : 1.52, 0),
    center = home.clone(),
    dest = home.clone();
  const clamp = T.MathUtils.clamp,
    reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let yaw = 0.53,
    pitch = 0.48,
    angle = yaw,
    elevation = pitch,
    zoom = 1,
    scale = 1,
    aspect = 1,
    raf = 0,
    active = -1,
    hot = -1;
  function render() {
    raf = 0;
    const k = reduce ? 1 : 0.28;
    yaw += (angle - yaw) * k;
    pitch += (elevation - pitch) * k;
    zoom += (scale - zoom) * k;
    center.lerp(dest, k);
    // Reserve a margin around the walls and floor in narrow viewports.
    const x = 20.35, z = 13.44, y = 6.67;
    const ax = Math.abs(Math.cos(yaw)), az = Math.abs(Math.sin(yaw));
    const phoneWidth = 1.06 * Math.max(
      x * ax + z * az,
      aspect * (Math.cos(pitch) * y + Math.sin(pitch) * (x * az + z * ax)),
    );
    const w = (compact.matches ? phoneWidth : Math.max(23.4, 14.10 * aspect)) / zoom;
    Object.assign(cam, {
      left: -w / 2,
      right: w / 2,
      top: w / (2 * aspect),
      bottom: -w / (2 * aspect),
    });
    cam.position
      .setFromSphericalCoords(34, Math.PI / 2 - pitch, yaw)
      .add(center);
    cam.lookAt(center);
    cam.updateProjectionMatrix();
    highlights.forEach((glow, key) => {
      glow.visible = key === active || key === hot;
    });
    const moving =
      Math.abs(angle - yaw) +
        Math.abs(elevation - pitch) +
        Math.abs(scale - zoom) +
        center.distanceTo(dest) >
      0.002;
    if (renderer) renderer.render(scene, cam);
    else paint!(cam, moving);
    if (moving) request();
  }
  function request() {
    if (!raf) raf = requestAnimationFrame(render);
  }
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w && h) {
      aspect = w / h;
      renderer?.setSize(w, h, false);
      request();
    }
  });
  resize.observe(canvas);
  function changeViewport() {
    const atHome = dest.equals(home);
    home.y = compact.matches ? 2.665 : 1.52;
    if (atHome) dest.copy(home);
    request();
  }
  compact.addEventListener("change", changeViewport);
  function hit(e: PointerEvent) {
    const b = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      1 - ((e.clientY - b.top) / b.height) * 2,
    );
    ray.setFromCamera(pointer, cam);
    return (ray.intersectObjects(picks, false)[0]?.object.userData.pos ??
      -1) as number;
  }
  let press:
    | { x: number; y: number; a: number; p: number; id: number; drag: boolean }
    | undefined;
  const resetHover = () => {
    hot = -1;
    hover(-1, 0, 0);
    canvas.style.cursor = "grab";
    request();
  };
  const wheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || !e.deltaY || Math.abs(e.deltaX)>Math.abs(e.deltaY)) return;
    e.preventDefault();
    const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?Math.max(320,canvas.clientHeight):1);
    scale=clamp(scale*Math.exp(-clamp(dy,-300,300)*.0024),.68,2.8);
    request();
  };
  canvas.addEventListener("wheel",wheel,{passive:false});
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    resetHover();
    canvas.setPointerCapture(e.pointerId);
    press = {
      x: e.clientX,
      y: e.clientY,
      a: angle,
      p: elevation,
      id: e.pointerId,
      drag: false,
    };
    canvas.style.cursor = "grabbing";
  };
  canvas.onpointermove = (e) => {
    if (!e.isPrimary) return;
    if (press) {
      const x = e.clientX - press.x,
        y = e.clientY - press.y;
      if (Math.hypot(x, y) > 5) press.drag = true;
      if (press.drag) {
        angle = press.a - x * 0.009;
        elevation = clamp(press.p + y * 0.007, 0.13, 1.26);
        request();
      }
      return;
    }
    if (e.pointerType === "touch") return;
    const pos = hit(e);
    if (pos !== hot) {
      hot = pos;
      request();
    }
    canvas.style.cursor = hot === -1 ? "grab" : "pointer";
    hover(hot, e.offsetX, e.offsetY);
  };
  canvas.onpointerleave = () => {
    if (!press) resetHover();
  };
  canvas.onpointerup = (e) => {
    if (press?.id !== e.pointerId) return;
    const pos = press.drag ? -1 : hit(e);
    press = undefined;
    resetHover();
    if (pos !== -1) select(pos);
  };
  canvas.onpointercancel = () => {
    press = undefined;
    resetHover();
  };
  canvas.oncontextmenu = (e) => e.preventDefault();
  return {
    reset() {
      angle = 0.53;
      elevation = 0.48;
      scale = 1;
      dest.copy(home);
      request();
    },
    zoom(n: number) {
      scale = clamp(scale + n, 0.68, 2.8);
      request();
    },
    focus(pos: number | null) {
      active = pos ?? -1;
      const pt = centers.get(active);
      if (pt) {
        angle = active % 9 < 3 ? 1.01 : 0.29;
        elevation = 0.34;
        scale = compact.matches ? 1.34 : 1.58;
        dest.copy(pt).multiplyScalar(0.79);
      } else {
        angle = 0.53;
        elevation = 0.48;
        scale = 1;
        dest.copy(home);
      }
      request();
    },
    dispose() {
      resize.disconnect();
      compact.removeEventListener("change", changeViewport);
      canvas.removeEventListener("wheel",wheel);
      cancelAnimationFrame(raf);
      canvas.oncontextmenu =
        canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onpointerleave =
          null;
      for (const g of geo.values()) g.dispose();
      for (const r of resources) r.dispose();
      luz.shadow.dispose();
      if (!renderer) return;
      const gl = renderer.getContext();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      renderer.resetState();
      renderer.dispose();
    },
  };
}
