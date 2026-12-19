// Standing-only extension for the FebruarySea rig. Use its 3D cross sections,
// surface markings and clipping; keep the original renderer and vendor files intact.
import { TORSO_SECTIONS } from './vendor/workout-motion/dist/studies/torso-curve.js';
import { torsoLandmarks } from './vendor/workout-motion/dist/studies/anatomy.js';
import { flattenPath,clipLineOutside,clipLineInside } from './vendor/workout-motion/dist/studies/contours.js';
import { BODY, v, dot } from './vendor/workout-motion/dist/studies/rig.js';
import { SIDES } from './vendor/workout-motion/dist/studies/expansion-common.js';

const rad = Math.PI/180;
function ramp(x) {
  const t=Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
}

// Blend out above the clavicles and below the rib cage. The front of each rib
// ring rises more than the back as it tips up. Units are metres.
export function liftRibs(point, hipY, amount) {
  const t=(point.y-hipY)/BODY.torso;
  const weight=ramp((t-.41)/.36)*ramp((1.1-t)/.25);
  const lift=weight*(amount-.35);
  const a=lift*8*rad;
  return v(point.x,point.y+.006*lift+point.z*Math.sin(a),
           point.z*Math.cos(a)+.029*lift);
}

// Keep the same projection and smooth stroke convention as the upstream artwork.
function spline(points,closed=false) {
  const n=points.length;
  const at=i=>points[closed?(i+n)%n:Math.max(0,Math.min(n-1,i))];
  const xy=([x,y])=>[+x.toFixed(2),+y.toFixed(2)].join(',');
  const control=(p,a,b)=>p.map((x,k)=>x+(b[k]-a[k])*(closed ? .75 : 1)/6);
  let d='M'+xy(points[0]);
  for(let i=0;i<n-(closed?0:1);i++){
    const a=at(i-1),b=at(i),c=at(i+1),e=at(i+2);
    d+='C'+xy(control(b,a,c))+' '+xy(control(c,e,b))+' '+xy(c);
  }
  return closed?d+'Z':d;
}

export function drawRibs(parts,pose,amount) {
  const yaw=pose.camera.yaw*rad, pitch=pose.camera.pitch*rad;
  const right=v(Math.cos(yaw),0,-Math.sin(yaw));
  const up=v(-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch));
  const hipY=pose.joints.leftHip.y;
  const project=p=>{
    const q=liftRibs(p,hipY,amount);
    return [180+132*dot(q,right),315-132*dot(q,up)];
  };
  // Find the two silhouette points of each tilted elliptical section.
  const edges=[[],[]];
  for (const [t,rx,rz] of TORSO_SECTIONS){
    const y=hipY+t*BODY.torso;
    const dx=rx*right.x;
    const dz=right.z*(liftRibs(v(0,y,rz),hipY,amount).z-liftRibs(v(0,y,0),hipY,amount).z);
    const width=Math.hypot(dx,dz);
    for (const [i,sign] of [-1,1].entries())
      edges[i].push(project(v(sign*rx*dx/width,y,sign*rz*dz/width)));
  }
  const byId=new Map(parts.map(part=>[part.id,part]));
  const torso=spline([...edges[0],...edges[1].reverse()],true);
  const caps=flattenPath(byId.get('neck').d);
  if (yaw===0) for (const [side] of SIDES) caps.push(...flattenPath(byId.get(side+'-shoulder-fill').d));
  byId.get('torso').d=torso;
  byId.get('torso-outline').d=clipLineOutside(torso,caps);
  const waistband=flattenPath(byId.get('shorts').d);
  for(const mark of torsoLandmarks(pose)){
    if(mark.id.endsWith('neck-tendon') || mark.id.endsWith('rectus-side')) continue;
    if(mark.points.some(p=>p.y>hipY+.41*BODY.torso)){
      const d=spline(mark.points.map(project));
      byId.get(mark.id).d=mark.id.endsWith('oblique')?clipLineOutside(d,waistband):d;
    }
  }
}

// In the two angled views the far arm stays behind the neck and chest.
// In front view both foreshortened arms and hands cover the chest.
export function drawArms(parts,pose,project) {
  const {joints}=pose;
  const armPart=/^(left|right)-(shoulder|upper-arm|deltoid|biceps|triceps|forearm|elbow|hand|grip|finger|wrist|thumb)/;
  const body=parts.filter(p=>!armPart.test(p.id));
  const hands=parts.filter(p=>/^(left|right)-(hand|grip|finger)/.test(p.id));
  if (pose.camera.yaw!==0) {
    const torso=flattenPath(body.find(p=>p.id==='torso').d);
    const arm=side=>[
      ...sideArm(side,joints,project,torso),
      ...hands.filter(p=>p.id.startsWith(side+'-'))
    ];
    // Far-side muscle markings would otherwise be drawn through the torso.
    const visible=body.filter(p=>!p.id.startsWith('anatomy-left-'));
    const inset=torso.map(line=>line.map(({x,y})=>({x:x+1.5,y})));
    for (const part of visible) {
      if (/^anatomy-(right-rectus|linea|sternum)/.test(part.id)) {
        part.d=clipLineInside(part.d,inset);
      }
      if (part.id==='anatomy-right-neck-tendon') {
        const [start]=flattenPath(visible.find(p=>p.id==='anatomy-right-clavicle').d)[0];
        const end=flattenPath(part.d)[0].at(-1);
        part.d=spline([[start.x+1,start.y],[end.x-1,124],[end.x+1.5,end.y]]);
      }
    }
    return [...arm('left'),...visible,...arm('right')];
  }
  const chestEnds=flattenPath(body.find(p=>p.id==='torso-outline').d)
    .flatMap(line=>[line[0],line.at(-1)]);
  for (const [side,sign] of SIDES) {
    const [sx,sy]=project(joints[side+'Shoulder']);
    const [ex,ey]=project(joints[side+'Elbow']);
    const [wx,wy]=project(joints[side+'Wrist']);
    // The two short strokes between neck and shoulder end at the cap seams.
    const seam=chestEnds.filter(p=>p.y<sy).reduce((a,b)=>
      Math.abs(a.x-sx)<Math.abs(b.x-sx) ? a : b);
    const at=(x,y)=>(dx,dy)=>[+(x+sign*dx).toFixed(2),+(y+dy).toFixed(2)].join(',');
    const s=at(sx,sy), e=at(ex,ey), w=at(wx,wy);
    const spread=Math.abs(ex-sx);
    // Projected upper arm spans 8.3 to 39.7 SVG units along this sweep.
    const t=Math.max(0,Math.min(1,(spread-8.3)/31.4));
    const draw=(id,d,detail=false)=>body.push({
      id:side+'-'+id,d,fill:detail?'none':'var(--figure-paper)',
      stroke:detail?'var(--figure-detail)':'var(--figure-ink)',width:detail ? .95 : 1.45
    });
    draw('upper-arm','M'+seam.x+','+seam.y+
      'C'+s(-3,-7-3*t)+' '+s(4,-7-3*t)+' '+s(8+4*t,-4-3*t)+
      'C'+s(11+8*t,-2-3*t)+' '+e(5-6*t,-7)+' '+e(5.4,0)+
      'C'+e(5,3)+' '+e(1,3)+' '+e(-3,3+2*t)+
      'C'+s(spread*.55,13.7)+' '+s(0,12)+' '+s(-6,7.5));
    draw('deltoid','M'+s(-1,-3)+'Q'+s(4+3*t,-1)+' '+s(3+7*t,4.3),true);
    draw('biceps','M'+s(2+5*t,5.5)+'Q'+s(3+13*t,8.5)+' '+s(4+21*t,7),true);
    draw('forearm','M'+w(-3.8,0)+
      'C'+w(-4.4,-2)+' '+e(-7,-1)+' '+e(-3,-3)+
      'C'+e(1,-5)+' '+e(6,-3)+' '+e(5.7,1)+
      'Q'+e(5.5,5)+' '+w(3.8,0));
  }
  return body.concat(hands);
}

// Local coordinates along the projected bone and perpendicular to it.
function bone([x,y],[endX,endY]) {
  const length=Math.hypot(endX-x,endY-y);
  const dx=(endX-x)/length, dy=(endY-y)/length;
  return (t,r,offset=0)=>{
    const along=t*length+offset;
    return [x+dx*along-dy*r,y+dy*along+dx*r].map(n=>+n.toFixed(2)).join(',');
  };
}

function sideArm(side,joints,project,torso) {
  const [shoulder,elbow,wrist]=['Shoulder','Elbow','Wrist'].map(k=>project(joints[side+k]));
  const u=bone(shoulder,elbow), f=bone(elbow,wrist);
  const upper='M'+u(0,9)+
    'C'+u(.33,10)+' '+u(.7,7)+' '+u(1,5)+
    'C'+u(1,5,6.6)+' '+u(1,-5,6.6)+' '+u(1,-5)+
    'C'+u(.73,-7)+' '+u(.38,-11)+' '+u(0,-9);
  const cap='C'+u(0,-8,-9)+' '+u(0,4,-11)+' '+u(0,7.8,-4);
  const shoulderEdge='Q'+u(0,9,-2)+' '+u(0,9);
  const upperFill=upper+cap+shoulderEdge+'Z';
  const lower='M'+f(0,5)+
    'C'+f(.35,7.8)+' '+f(.48,6.3)+' '+f(1,3)+
    'L'+f(1,-3)+'C'+f(.49,-6)+' '+f(.35,-7.5)+' '+f(0,-5);
  const tip='C'+f(0,-5,-6.7)+' '+f(0,5,-6.7)+' '+f(0,5);
  const lowerFill=lower+tip+'Z';
  // Stroke only the outside of the union, after both fills. Otherwise
  // the forearm masks half of the upper-arm stroke at the shared elbow.
  const outline=clipLineOutside(upper,flattenPath(lowerFill))+
    clipLineOutside('M'+u(0,-9)+cap,torso)+'M'+u(0,7.8,-4)+shoulderEdge;
  const rim=clipLineOutside(lower+tip,flattenPath(upperFill));
  const parts=[];
  function path(id,d,fill='none',stroke='none',width=0) {
    parts.push({id:side+'-'+id,d,fill,stroke,width});
  }
  const ink='var(--figure-ink)', paper='var(--figure-paper)', detail='var(--figure-detail)';
  path('upper-arm',upperFill,paper);
  path('deltoid','M'+u(0,5)+'Q'+u(.28,5)+' '+u(.44,-2),'none',detail,1);
  path('biceps','M'+u(.28,-4)+'Q'+u(.52,-6)+' '+u(.78,-2),'none',detail,1);
  path('forearm',lowerFill,paper);
  path('upper-arm-outline',outline,'none',ink,1.45);
  path('forearm-outline',rim,'none',ink,1.45);
  path('forearm-tendon','M'+f(.09,1)+'C'+f(.38,4)+' '+f(.46,2)+' '+f(.88,0),'none',detail,.95);
  return parts;
}
