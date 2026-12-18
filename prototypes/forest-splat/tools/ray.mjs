import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 720, height: 450 } })).newPage();
const [url, ...pts] = process.argv.slice(2);
await p.goto(url); await p.waitForFunction(() => window.__ready, null, { timeout: 60000 }); await p.waitForTimeout(1500);
const r = await p.evaluate(async (pts) => {
  const THREE = await import('three');
  const { camera, meshes } = window.__spark;
  const rc = new THREE.Raycaster(); const out = [];
  for (const [x, y] of pts) {
    rc.setFromCamera(new THREE.Vector2(x / 360 - 1, 1 - y / 225), camera);
    const hits = rc.intersectObjects(meshes, false);
    out.push([x, y, hits[0] ? hits[0].point.toArray().map(v => +v.toFixed(2)) : null]);
  }
  return out;
}, pts.map(s => s.split(',').map(Number)));
console.log(JSON.stringify(r)); await b.close();
