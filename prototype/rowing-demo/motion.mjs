// Unloaded standing high row. Distances in metres. Coaching references in README.
import { BODY, add, mul, unit, v, cross, dot, sub } from './vendor/workout-motion/dist/studies/rig.js';
import { standing, SIDES } from './vendor/workout-motion/dist/studies/expansion-common.js';
import { drawStudy, pathsMarkup } from './vendor/workout-motion/dist/studies/draw.js';
import { flattenPath, pointInPolygon } from './vendor/workout-motion/dist/studies/contours.js';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import {drawRibs,liftRibs,drawArms} from './thorax.mjs';

const rad = Math.PI / 180;
function direction(angle, drop) {
  return v(Math.sin(angle)*Math.cos(drop), -Math.sin(drop), Math.cos(angle)*Math.cos(drop));
}
function pose(amount, yaw) {
  const joints = standing(), handholds = {};
  // The renderer derives the neck base and spine axis from torsoShoulders.
  // Anchor them to the neutral stance before moving the shoulder joints.
  const torsoShoulders = mul(add(joints.leftShoulder,joints.rightShoulder),.5);
  // Ease shoulder retraction in before the elbows bend.
  const scapula = 1 - (1-amount)**1.65;
  const pull = Math.max(0,(amount-.06)/.94);
  for (const [side, sign] of SIDES) {
    // Keep forearms facing forward and hands at chest level, with elbows wide.
    // Counter-rotate slightly in mid-pull to limit the hands' sideways arc.
    const upper = direction(sign*(12+75*pull)*rad, (5+4*pull)*rad);
    const lower = direction(sign*(5-16*pull-8*Math.sin(Math.PI*pull))*rad, (4-4*pull)*rad);
    const shoulder = joints[side+'Shoulder'] = add(joints[side+'Shoulder'],
      v(-sign*.009*scapula,-.006*scapula,.028-.058*scapula));
    const elbow = joints[side+'Elbow'] = add(shoulder,mul(upper,BODY.upperArm));
    const wrist = joints[side+'Wrist'] = add(elbow,mul(lower,BODY.forearm));
    // Same loose grip throughout to avoid an abrupt palm/fist silhouette swap.
    handholds[side] = {center:add(wrist,mul(lower,.048)),axis:unit(cross(lower,v(0,-1,0))),grip:'pronated'};
    const angle = Math.acos(-dot(upper,lower))/rad;
    assert.ok(wrist.z > .23 && wrist.x*sign > .24);
    assert.ok(elbow.y < shoulder.y && shoulder.y-elbow.y < .055);
    if (amount===0) assert.ok(angle>170 && angle<179);
    if (amount===1) assert.ok(angle>80 && angle<100);
    for (const [a,b,len] of [[shoulder,elbow,BODY.upperArm],[elbow,wrist,BODY.forearm]]) {
      assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-len)<1e-8);
    }
  }
  return {joints,torsoShoulders,handholds,feet:'air',surfaceFeet:true,exactSurfaceContours:true,
    shorts:{hipFlexion:true,anchoredWaist:true,continuousYoke:true},
    localOcclusion:{hips:true,elbows:true,shoulders:true},occlusion:'surface',
    supportOcclusion:true,camera:{yaw,pitch:10}};
}

// Precompute the reversible sweep. Deduplicate identical paths (feet, legs, etc.).
const paths = new Map();
function projection(yaw) {
  const a=yaw*rad, b=10*rad;
  const right=v(Math.cos(a),0,-Math.sin(a));
  const up=v(-Math.sin(a)*Math.sin(b),Math.cos(b),-Math.cos(a)*Math.sin(b));
  return q=>[180+132*dot(q,right),315-132*dot(q,up)].map(n=>+n.toFixed(2));
}

// Test the generated surfaces as well as the skeleton. Both bones must
// still reach the joint after projection and clipping in every frame.
function checkArms(parts,{joints,camera},project) {
  const layer=id=>parts.findIndex(p=>p.id===id);
  const torso=layer('torso');
  for (const [side] of SIDES) {
    const upper=layer(side+'-upper-arm'), fore=layer(side+'-forearm'), hand=layer(side+'-hand');
    assert.ok(upper>=0 && upper<fore && fore<hand);
    assert.ok(camera.yaw && side==='left' ? hand<torso : torso<upper);
    for (const [joint,layers] of [['Shoulder',[upper]],['Elbow',[upper,fore]],['Wrist',[fore,hand]]]) {
      const [x,y]=project(joints[side+joint]);
      for (const index of layers) {
        const {id,d}=parts[index];
        assert.ok(pointInPolygon({x,y},flattenPath(d)[0]),id+' misses '+joint+' at yaw '+camera.yaw);
      }
    }
  }
}
// Project the midpoint of the fists for the oblique view to clear the torso.
// In front view the elbow spread is more legible than the fists' depth.
function guidePoints(yaw) {
  const project=projection(yaw);
  const ends=[pose(0,yaw),pose(1,yaw)];
  if (yaw===0) return SIDES.map(([side])=>ends.map(p=>project(p.joints[side+'Elbow'])));
  return [ends.map(({handholds:{left,right}})=>{
    const near=project(right.center), far=project(left.center);
    return [yaw===59 ? (near[0]+far[0])/2 : near[0], near[1]];
  })];
}
const angles = [59,82,0];
const views = angles.map(yaw=>{
  let previous, previousChest;
  const project=projection(yaw);
  const anchored = new Map();
  // The upstream shorts use the moving shoulders to infer pelvic tilt.
  // Reuse the neutral lower-body geometry, including the garment clipping.
  const rest = pose(0,yaw);
  Object.assign(rest.joints,standing());
  const lowerBody = new Map(drawStudy(rest)
    .filter(p=>/shorts|waistband|-(leg|calf|shin|quadriceps)|rectus-side|linea-lower/.test(p.id))
    .map(p=>[p.id,p.d]));
  return Array.from({length:33},(_,i)=>{
    const current = pose(i/32,yaw);
    const {joints} = current;
    if (previous) {
      for (const [side] of SIDES) {
        for (const joint of ['Wrist','Elbow','Shoulder']) {
          const delta = sub(joints[side+joint],previous[side+joint]);
          assert.ok(delta.z <= 1e-8 && Math.hypot(delta.x,delta.y,delta.z)<.021);
        }
        for (const joint of ['Hip','Ankle','Toe']) assert.deepEqual(joints[side+joint],previous[side+joint]);
      }
      assert.deepEqual(joints.head,previous.head);
    }
    previous=joints;
    let parts = drawStudy(current).filter(part=>part.id!=='floor');
    for (const part of parts) if (lowerBody.has(part.id)) part.d=lowerBody.get(part.id);
    // Chest opening follows the early shoulder movement and peaks at the pull.
    const lift = (i/32)**1.2;
    drawRibs(parts,current,lift);
    parts=drawArms(parts,current,project);
    checkArms(parts,current,project);
    const hipY=joints.leftHip.y;
    const sternum=liftRibs(v(0,hipY+BODY.torso*.8,.12),hipY,lift);
    const waist=v(0,hipY+BODY.torso*.34,.096);
    assert.deepEqual(liftRibs(waist,hipY,lift),waist);
    if (previousChest) {
      assert.ok(sternum.y>previousChest.y && sternum.z>previousChest.z);
      assert.ok(sternum.z-previousChest.z<.002);
    }
    previousChest=sternum;
    // A fixed joint alone does not guarantee a fixed rendered neck contour.
    for (const id of ['head','neck','anatomy-navel','waistband']) {
      const d = parts.find(part=>part.id===id)?.d;
      assert.ok(d, 'Missing '+id);
      if (i===0) anchored.set(id,d);
      else assert.equal(d,anchored.get(id),id+' moved at yaw '+yaw+', frame '+i);
    }
    if (!i) anchored.set('torso',parts.find(p=>p.id==='torso').d);
    if (i===32) assert.notEqual(parts.find(p=>p.id==='torso').d,anchored.get('torso'));
    return parts.map(part=>{
      assert.ok(!/NaN|Infinity|undefined/.test(part.d));
      if (part.id.includes('shorts') && part.fill.startsWith('var')) part.fill='#548678';
      const markup = pathsMarkup([part]);
      if (!paths.has(markup)) paths.set(markup,paths.size);
      return paths.get(markup);
    });
  });
});
await writeFile(new URL('frames.js',import.meta.url),
  '// FebruarySea workout-motion · PolyForm Noncommercial 1.0.0 · see ATTRIBUTION.txt\n'+
  'const paths = '+JSON.stringify([...paths.keys()],null,1)+';\nconst views = '+JSON.stringify(views)+';\n'+
  'const guides = '+JSON.stringify(angles.map(guidePoints))+';\n');
console.log(views.length+' views × '+views[0].length+' poses, '+paths.size+' unique paths');
