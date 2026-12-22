// Lower-body studies for the same FebruarySea H2 renderer as motion.mjs.
import { BODY, add, sub, mul, length, v } from './vendor/workout-motion/dist/studies/rig.js';
import { body, arm, SIDES, Y } from './vendor/workout-motion/dist/studies/expansion-common.js';
import { shoeGeometry } from './vendor/workout-motion/dist/studies/feet.js';
import { drawStudy, pathsMarkup } from './vendor/workout-motion/dist/studies/draw.js';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const rad = Math.PI/180, reach = .866, ankleHeight = .07;
const smooth = x => x*x*(3-2*x);
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-7, a+' != '+b);

// Keep the forefoot on the ground throughout the rise. Shoe coordinates are
// relative to the ankle, including a 7 cm offset to the bottom of the sole.
function calf(t) {
  const angle = 27*rad*smooth(t);
  const forward = v(0,-Math.sin(angle),Math.cos(angle));
  const normal = v(0,Math.cos(angle),Math.sin(angle));
  const foot = {forward,normal};
  const base = add(mul(normal,ankleHeight),sub(v(0,0,.19),mul(forward,.19)));
  const ankles = SIDES.map(([,sign])=>add(base,v(sign*.125,0,0)));
  const hips = add(base,v(0,Math.sqrt(reach**2-.025**2-(.055*smooth(t))**2),.055*smooth(t)));
  return {hips,ankles,footFrames:{left:foot,right:foot},camera:{yaw:78,pitch:7}};
}

// Front view. First transfer weight over the fixed support foot, then abduct
// the free leg. The opposite side uses the same sweep reflected in the SVG.
function side(t) {
  const shift = .114*smooth(Math.min(1,t/.38));
  const lift = smooth(Math.max(0,(t-.29)/.71));
  const hips = v(-shift,ankleHeight+Math.sqrt(reach**2-shift**2),0);
  const angle = Math.asin(shift/reach)+lift*26*rad;
  const free = add(hips,v(BODY.hipHalf+reach*Math.sin(angle),-reach*Math.cos(angle),0));
  const roll = angle-Math.asin(shift/reach);
  const ankles = [v(-BODY.hipHalf,ankleHeight,0),free];
  const footFrames = {
    left:{forward:v(0,0,1),normal:Y},
    right:{forward:v(0,0,1),normal:v(-Math.sin(roll),Math.cos(roll),0)}
  };
  return {hips,ankles,footFrames,camera:{yaw:0,pitch:6}};
}

function poseAt(make,t) {
  const {hips,ankles,footFrames,camera} = make(t);
  // Render about a fixed pelvis so unchanged paths can be shared across frames.
  const offset = sub(hips,v(0,.935,0));
  const joints = body(sub(hips,offset),Y,ankles.map(a=>sub(a,offset)));
  const pose = {joints,camera,footFrames,feet:'air',surfaceFeet:true,exactSurfaceContours:true,
    shorts:{hipFlexion:true,anchoredWaist:true,continuousYoke:true},
    localOcclusion:{hips:true,elbows:true,shoulders:true},occlusion:'surface'};
  for (const [name,sign] of SIDES) {
    const joint = part=>joints[name+part];
    arm(joints,name,add(joint('Hip'),v(sign*.058,.105,.106)),v(sign,0,-.12));
    const shoe = shoeGeometry(pose,name);
    joints[name+'Toe'] = shoe.point(.17,0,.04);
    for (const [a,b,len] of [['Hip','Knee',BODY.thigh],['Knee','Ankle',BODY.shin],
      ['Shoulder','Elbow',BODY.upperArm],['Elbow','Wrist',BODY.forearm]]) {
      close(length(sub(joint(a),joint(b))),len);
    }
    const ground = Math.min(...shoe.points.map(p=>p.y+offset.y));
    assert.ok(ground>=-1e-7);
    if (make===calf) {
      const toe = add(shoe.point(.19,0,.015),offset);
      close(toe.y,0);
      close(toe.z,.19);
      if (t===1) assert.ok(shoe.point(-.065,0,.015).y+offset.y>.10);
    } else if (name==='left') {
      close(ground,0);
      close(joint('Ankle').x+offset.x,-BODY.hipHalf);
    } else if (t===1) {
      assert.ok(ground>.08 && joint('Ankle').x+offset.x>.44);
    }
  }
  const yaw=camera.yaw*rad, pitch=camera.pitch*rad;
  const dx=offset.x*Math.cos(yaw)-offset.z*Math.sin(yaw);
  const dy=offset.y*Math.cos(pitch)-(offset.x*Math.sin(yaw)+offset.z*Math.cos(yaw))*Math.sin(pitch);
  return {pose,translate:[dx*132,-dy*132].map(n=>+n.toFixed(3))};
}

// Clipped surfaces contain many near-collinear samples. Keep the endpoints
// of every subpath and limit deviation to 0.05 SVG units at source scale.
function simplify(d) {
  if (d.length<180 || /[^MLZ.,0-9-]/.test(d)) return d;
  return d.replace(/M[\d.,L-]+/g,segment=>{
    const raw=segment.slice(1).split('L');
    const points=raw.map(s=>s.split(',').map(Number));
    function trace(a,b) {
      const [x,y]=points[a], dx=points[b][0]-x, dy=points[b][1]-y;
      let max=.05, mid;
      for(let i=a+1;i<b;i++){
        const u=points[i][0]-x, w=points[i][1]-y;
        const t=Math.min(1,Math.max(0,(u*dx+w*dy)/(dx*dx+dy*dy||1)));
        const distance=Math.hypot(u-t*dx,w-t*dy);
        if(distance>max) { max=distance; mid=i; }
      }
      return mid ? trace(a,mid)+'L'+trace(mid,b) : raw[b];
    }
    return raw.length<3 ? segment : 'M'+raw[0]+'L'+trace(0,raw.length-1);
  });
}

const pool = new Map();
function build(make) {
  return Array.from({length:49},(_,i)=>{
    const {pose,translate} = poseAt(make,i/48);
    const parts = drawStudy(pose).filter(p=>p.id!=='floor');
    // The outer edges of the akimbo arm and shoulder stop just short of
    // one another in front view. Join their projected endpoints.
    if (make===side) for (const [name] of SIDES) {
      const contour=parts.find(p=>p.id===name+'-shoulder-contour');
      const arm=parts.find(p=>p.id===name+'-upper-arm-outline');
      const edge=d=>d.split(/[ML]/).at(name==='left'?1:-1).split(',').map(Number);
      const a=edge(arm.d), b=edge(contour.d);
      assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<3);
      contour.d+='M'+a+'L'+b;
    }
    for (const id of ['head','torso','left-leg','right-leg','left-shoe','right-shoe'])
      assert.ok(parts.some(p=>p.id===id && p.d.length>5),id);
    const ids = parts.map(part=>{
      assert.ok(!/NaN|Infinity|undefined/.test(part.d));
      part.d=simplify(part.d);
      if (part.id.includes('shorts') && part.fill.startsWith('var')) part.fill='#548678';
      const path=pathsMarkup([part]);
      if (!pool.has(path)) pool.set(path,pool.size);
      return pool.get(path);
    });
    return {translate,ids};
  });
}

const poses = {calf:build(calf),side:build(side)};
await writeFile(new URL('lower-frames.js',import.meta.url),
  '// FebruarySea workout-motion · PolyForm Noncommercial 1.0.0 · see ATTRIBUTION.txt\n'+
  'const lowerPaths = '+JSON.stringify([...pool.keys()],null,1)+';\n'+
  'const lowerPoses = '+JSON.stringify(poses)+';\n');
console.log('PASS · 2 × 49 lower-body poses, '+pool.size+' unique paths');
