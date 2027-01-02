import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useTexture } from '@react-three/drei';
import { CanvasTexture, Float32BufferAttribute, PlaneGeometry, ExtrudeGeometry, Path, Shape, SRGBColorSpace, Vector2, Vector3, CatmullRomCurve3, DoubleSide, RepeatWrapping, InstancedMesh, Object3D, Quaternion, Euler } from 'three';

import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useThree } from '@react-three/fiber';
type XYZ = [number, number, number];
const deckFiles = (names:string[]) => names.map(s=>import.meta.env.BASE_URL+'milano/'+s+'.webp');
const trimFiles=deckFiles(['enamel','enamel-response']);
const panelFiles=deckFiles(['access-cover','cover-response','worktop','worktop-response','pad','pad-response']);
function useTrim(){
    const [map,data]=useTexture(trimFiles);
    map.colorSpace=SRGBColorSpace;
    map.wrapS=data.wrapS=RepeatWrapping;
    map.anisotropy=data.anisotropy=4;
    return {map,bumpMap:data,roughnessMap:data,metalnessMap:data};
}
function Surface({p,s,r=[0,0,0],kind='paint',tint='#ffffff'}:{p:XYZ;s:[number,number];r?:XYZ;kind?:'paint'|'cover'|'rubber';tint?:string}){
    const mats=useTexture(panelFiles),idx=kind==='cover'?0:kind==='paint'?2:4;
    const [map,data]=mats.slice(idx,idx+2);map.colorSpace=SRGBColorSpace;map.anisotropy=data.anisotropy=4;
    const [w,h]=s;
    const worktop=kind==='paint' && r[0]===-Math.PI/2;
    const center=worktop && p[0]===0;
    const geo=useMemo(()=>{
        // Bake the cabinet rebates and the shadow below the sill into vertex
        // colours. A broad patch of warm bounce fades across the worktop.
        const g=new PlaneGeometry(w,h,worktop?48:20,worktop?40:12);
        const pos=g.attributes.position, colors=[];
        for(let i=0;i<pos.count;i++){
            const x=pos.getX(i), y=pos.getY(i);
            const edge=Math.min(w/2-Math.abs(x),h/2-Math.abs(y));
            const occlusion=worktop
                ? .88-.52*Math.exp(-Math.abs(y-3.02)*2.3)-.24*Math.exp(-Math.abs(y-1.76)*6)
                : 1-.52*Math.exp(-edge*25)-.29*Math.exp(-(h/2-y)*6);
            const spill=center ? Math.exp(-((x+1.52)**2*.53+(y-.85)**2*.46)) : 0;
            colors.push(occlusion+spill*.79,occlusion+spill*.36,occlusion+spill*.1);
        }
        g.setAttribute('color',new Float32BufferAttribute(colors,3));
        return g;
    },[w,h,worktop,center]);
    useEffect(()=>()=>geo.dispose(),[geo]);
    return <mesh position={p} rotation={r} receiveShadow geometry={geo}><meshStandardMaterial vertexColors color={tint} map={map}
        roughnessMap={data} metalnessMap={data} bumpMap={data} bumpScale={kind==='cover'?.050:kind==='rubber'?.009:.023}
        roughness={1} metalness={1}/></mesh>;
}
type PlateProps = { p: XYZ; s: XYZ; color: string; metal?: number; rough?: number; r?: XYZ };
function Plate({ p, s, color, metal = .35, rough = .55, r = [0, 0, 0] }: PlateProps) {
    const finish=useTrim();
    const [w,h,d]=s;
    const geom=useMemo(()=>{
        const g=new RoundedBoxGeometry(w,h,d,1,Math.min(.055,w*.15,h*.15,d*.15));
        // Maintain paint grain along the long rails, including the sill.
        const uv=g.attributes.uv;
        for(let i=0;i<uv.count;i++) uv.setX(i,uv.getX(i)*Math.max(1,w/2.25));
        return g;
    },[w,h,d]);
    useEffect(()=>()=>geom.dispose(),[geom]);
    return <mesh position={p} rotation={r} geometry={geom} receiveShadow castShadow><meshStandardMaterial color={color} map={finish.map} roughnessMap={finish.roughnessMap} metalness={metal} roughness={rough*1.25} /></mesh>;
}
function Lamp({ p, s, color }: { p: XYZ; s: XYZ; color: string }) {
    return <mesh position={p}><boxGeometry args={s} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>;
}

function chamfer(width: number, height: number, cut: number) {
    const w = width / 2, h = height / 2;
    return [[-w + cut, -h], [w - cut, -h], [w, -h + cut], [w, h - cut], [w - cut, h], [-w + cut, h], [-w, h-cut], [-w,-h+cut]];
}
function contour<T extends Path>(p: T, pts: number[][]) {
    p.moveTo(pts[0][0], pts[0][1]);
    pts.slice(1).forEach(([x,y]) => p.lineTo(x,y));
    p.closePath();
    return p;
}
function Ring({ outer, inner, depth, z, color, cut, y, metal = .52 }: {
    outer: [number, number]; inner: [number, number]; depth: number; z: number; color: string; cut: number; y: number; metal?: number;
}) {
    const [ow, oh] = outer, [iw, ih] = inner;
    const finish=useTrim();
    const geo = useMemo(() => {
        const shape = contour(new Shape(), chamfer(ow,oh,cut));
        shape.holes.push(contour(new Path(), chamfer(iw,ih,Math.min(cut*.86,ih*.24)).reverse()));
        const g=new ExtrudeGeometry(shape, {depth, bevelEnabled:true, bevelSize:.025, bevelThickness:.025, bevelSegments:2, steps:1, curveSegments:2});
        // ExtrudeGeometry's default UVs are in world units: most of a large frame
        // samples one border texel. Unwrap each pressure rail along its own length.
        const pos=g.attributes.position,uv=g.attributes.uv;
        const a=chamfer((ow+iw)/2,(oh+ih)/2,(cut+Math.min(cut*.86,ih*.24))/2);
        for(let i=0;i<pos.count;i+=3){
            const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3,y=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3;
            let best=0,dist=Infinity;
            a.forEach(([ax,ay],j)=>{const [bx,by]=a[(j+1)%a.length],dx=bx-ax,dy=by-ay;
                const t=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
                const d=(x-ax-t*dx)**2+(y-ay-t*dy)**2;if(d<dist){best=j;dist=d}});
            const [ax,ay]=a[best],[bx,by]=a[(best+1)%a.length],len=Math.hypot(bx-ax,by-ay),dx=(bx-ax)/len,dy=(by-ay)/len;
            const strip=Math.max(.08,Math.abs(dy)*(ow-iw)/2+Math.abs(dx)*(oh-ih)/2);
            for(let k=i;k<i+3;k++){const x=pos.getX(k)-ax,y=pos.getY(k)-ay;
                // Fold the texture back along the inner wall. A flat projection
                // stretches a single row of texels through the gasket depth.
                const transverse=x*dy-y*dx;
                const inset=Math.max(0,depth-pos.getZ(k));
                uv.setXY(k,(x*dx+y*dy)/2.25,.5+transverse/strip-Math.sign(transverse)*inset/(strip+depth));}
        }
        return g;
    }, [ow,oh,iw,ih,cut,depth]);
    useEffect(() => () => geo.dispose(), [geo]);
    return <mesh geometry={geo} position={[0,y,z]} receiveShadow><meshStandardMaterial color={color} map={finish.map} roughnessMap={finish.roughnessMap} metalness={metal} roughness={.87} /></mesh>;
}

function Cable({ pts, color, radius = .025 }: { pts: XYZ[]; color: string; radius?: number }) {
    const curve = useMemo(() => new CatmullRomCurve3(pts.map(q => new Vector3(...q))), [pts]);
    return <mesh><tubeGeometry args={[curve, Math.max(16,pts.length*5),radius,6,false]} /><meshStandardMaterial color={color} roughness={.69} /></mesh>;
}

type BadgeKind = 'ticket'|'gauge'|'plate'|'card'|'note';
function Badge({ kind, p, size, r = [0,0,0] }: {kind: BadgeKind; p: XYZ; size: [number,number]; r?: XYZ}) {
    const map = useMemo(() => {
        const c=document.createElement('canvas'); c.width=768; c.height=256;
        const x=c.getContext('2d')!;
        x.fillStyle=kind==='ticket' ? '#d8b37e' : kind==='card' ? '#e8d1ac' : kind==='gauge' ? '#a6bba8' : '#273c3b'; x.fillRect(0,0,768,256);
        // Fixed grain and edge grime, for labels that look printed rather than backlit.
        let n = 71; const rand=()=> { n=(n*16807)%2147483647; return n/2147483647; };
        for(let i=0;i<3100;i++){
            x.fillStyle='rgba(25,24,20,'+(rand()*.115)+')'; x.fillRect(rand()*768, rand()*256, rand()*3+1, 1);
        }
        const ink=kind==='plate' ? '#d1c5a9':'#343a35';
        x.fillStyle=ink;
        const text=(t:string,px:number,py:number,font:string,col=ink)=>{x.font=font;x.fillStyle=col;x.fillText(t,px,py);};
        if(kind==='ticket'){
            x.fillStyle='#98482d';x.fillRect(0,0,768,40);
            text('ORBITAL TRANSIT AUTHORITY',22,28,'bold 20px monospace','#f4d9a7');
            text('KNOWHERE',26,131,'bold 79px sans-serif');text('ONE WAY    /    LOWER DOCKS',30,173,'bold 23px monospace');
            x.fillStyle=ink;x.fillRect(24,195,543,3);
            text('PASSENGER:  P. QUILL',29,227,'20px monospace');
            for(let i=0;i<38;i++){x.fillRect(590+i*4,56,(i%3)+1,144);}
        }else if(kind==='gauge'){
            x.fillStyle='#253d35';x.fillRect(7,7,754,242);
            x.beginPath();x.arc(383,510,405,Math.PI*1.25,Math.PI*1.75);x.strokeStyle='#ebd2a0';x.lineWidth=4;x.stroke();
            for(let i=0;i<=32;i++){const a=Math.PI*(1.25+i/64);x.strokeStyle=i>25?'#dc7f55':'#c4c8a2';x.lineWidth=i%4===0?5:2;x.beginPath();x.moveTo(383+Math.cos(a)*405,510+Math.sin(a)*405);x.lineTo(383+Math.cos(a)*(i%4===0?430:418),510+Math.sin(a)*(i%4===0?430:418));x.stroke();}
            x.strokeStyle='#df7449';x.lineWidth=6;x.beginPath();x.moveTo(374,256);x.lineTo(491,101);x.stroke();
            text('CABIN  /  01',27,224,'bold 22px monospace','#c4c8a2');
            // A stamped metal pivot, lead seal, calibration markings and a faint
            // off-axis reflection identify the instrument as a real covered dial.
            for(const [t,dx,dy] of [['0',129,155],['2',223,112],['4',321,92],['6',431,95],['8',529,113],['10',609,149]] as const)
                text(t,dx,dy,'16px monospace','#a5ae96');
            text('PRESS.  /  kPa × 10',477,218,'14px monospace','#bdc4a8');
            x.beginPath();x.arc(377,253,22,0,Math.PI*2);x.fillStyle='#777262';x.fill();
            x.beginPath();x.arc(377,253,13,0,Math.PI*2);x.fillStyle='#47453a';x.fill();
            const sheen=x.createLinearGradient(0,0,600,250);sheen.addColorStop(0,'rgba(205,220,205,.02)');sheen.addColorStop(.41,'rgba(205,220,205,.10)');sheen.addColorStop(.45,'rgba(205,220,205,.04)');sheen.addColorStop(1,'rgba(205,220,205,0)');
            x.fillStyle=sheen;x.fillRect(8,8,752,240);
        }else if(kind==='note'){
            x.fillStyle='#bda774';x.fillRect(0,0,768,256);
            x.rotate(-.018);text("DON'T TOUCH THE MIX.",24,135,'italic bold 61px serif','#39372b');
            text('— ROCKET',383,213,'italic bold 49px serif','#39372b');
        }else if(kind==='card'){
            x.fillStyle='#174d55';x.fillRect(17,14,734,165);
            x.fillStyle='#df895b';x.beginPath();x.arc(233,88,58,0,Math.PI*2);x.fill();
            x.fillStyle='#447276';x.beginPath();x.moveTo(16,179);x.lineTo(241,113);x.lineTo(360,153);x.lineTo(525,93);x.lineTo(752,156);x.lineTo(752,179);x.fill();
            text('GREETINGS FROM XANDAR',23,222,'italic bold 37px serif');
        }else{
            text('MILANO     /     CREW DECK',22,87,'bold 42px monospace');
            x.fillStyle='#ad744e';x.fillRect(22,118,720,6);
            text('PERSONAL EFFECTS   •   BERTH 02',23,188,'28px monospace');
        }
        const tex=new CanvasTexture(c);tex.colorSpace=SRGBColorSpace;tex.anisotropy=2;return tex;
    },[kind]);
    useEffect(()=>()=>map.dispose(),[map]);
    return <mesh position={p} rotation={r}><planeGeometry args={size} /><meshStandardMaterial map={map} metalness={kind==='plate'?.25:.03} roughness={.68} /></mesh>;
}

// Rolled edge and inset back on the headphone cups, one turned shell per ear.
const cupProfile=[
    [0,-.06],[.227,-.06],[.242,-.056],[.247,-.045],[.247,.025],[.236,.045],
    [.216,.059],[.196,.061],[.188,.05],[.18,.05],[.17,.061],[.128,.068],
    [.12,.063],[.112,.068],[0,.072]
].map(([radius,height])=>new Vector2(radius,height));

function Headphones() {
    const finish=useTrim();
    const foam=useTexture(import.meta.env.BASE_URL+'milano/earfoam.webp');foam.colorSpace=SRGBColorSpace;
    return <group position={[-4.20,.25,-1.0]} rotation={[.15,.05,-.19]} scale={.89}>
        <mesh position={[0,.18,-.03]}><torusGeometry args={[.60,.022,8,40,Math.PI]} /><meshStandardMaterial color="#bbc0b4" metalness={.85} roughness={.32} /></mesh>
        <mesh position={[0,.18,.025]}><torusGeometry args={[.60,.021,8,40,Math.PI]} /><meshStandardMaterial color="#858c76" metalness={.8} roughness={.39} /></mesh>
        <mesh position={[0,.18,0]} rotation={[0,0,.38]}><torusGeometry args={[.613,.043,8,28,Math.PI-.76]} /><meshStandardMaterial color="#373831" roughness={.9} /></mesh>
        {[-1,1].map(sign=><group key={sign} position={[sign*.59,-.09,0]} rotation={[.02,sign*-.45,sign*.13]}>
            <Plate p={[0,.09,0]} s={[.05,.31,.08]} color="#b1b3a6" metal={.72} />
            <mesh position={[0,-.13,0]} rotation={[0,0,-sign*Math.PI/2]}>
                <latheGeometry args={[cupProfile,36]}/>
                <meshStandardMaterial color="#393c35" map={finish.map} roughnessMap={finish.roughnessMap} roughness={.68} metalness={.34}/>
            </mesh>
            <mesh position={[-sign*.073,-.13,.055]} scale={[.42,1,1]}><sphereGeometry args={[.25,22,14]} /><meshStandardMaterial map={foam} bumpMap={foam} bumpScale={.007} color="#eac3a4" roughness={.98} /></mesh>
        </group>)}
        <Cable pts={[[-.62,-.34,.02],[-.82,-.82,-.04],[-.51,-1.17,.09],[.01,-1.13,.60],[.54,-1.29,.61],[.24,-1.48,.75]]} color="#242820" radius={.019} />
    </group>;
}

const lead:XYZ[]=[[.84,-1.26,.29],[1.02,-1.25,.83],[1.67,-1.26,1.30],[1.89,-1.26,1.73],[1.25,-1.25,1.91],[.95,-1.26,1.50],[1.40,-1.26,1.26],[1.94,-1.26,1.55],[2.44,-1.26,1.72]];
const tokens=[[-3.12,1.28,.133],[-3.365,1.23,.106],[-3.22,1.50,.095]];

// The soft contact layer is fixed to the bench. Repaint only when the
// cradles change position, and use a separate layer on top of the raised mat.
function Grounding(){
    const small=useThree(s=>s.size.width<720);
    const map=useMemo(()=>{
        const c=document.createElement('canvas');c.width=1024;c.height=512;
        const g=c.getContext('2d')!;
        g.translate(512,256);g.scale(100,100);
        function contact(x:number,z:number,w:number,d:number,angle=0){
            g.save();g.translate(x,z);g.rotate(angle);g.scale(w,d);
            const shade=g.createRadialGradient(0,0,.05,0,0,1);
            shade.addColorStop(0,'rgba(7,9,10,.95)');shade.addColorStop(.55,'rgba(7,9,10,.68)');shade.addColorStop(1,'rgba(7,9,10,0)');
            g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
        }
        for(const sign of [-1,1]){
            const k=small?.70:1;
            contact(sign*(small?1.47:2.8),small?-.42:0,1.34*k,.49*k,sign*(small?.24:.14));
        }
        contact(-4.13,-1.32,.55,.39);
        contact(2.61,1.72,.31,.095,.1);
        for(const [x,z,r] of tokens) contact(x+.009,z+.009,r*1.32,r*1.32);
        const curve=new CatmullRomCurve3(lead.map(v=>new Vector3(...v)));
        g.beginPath();
        for(const v of curve.getPoints(72)) g.lineTo(v.x+.02,v.z+.025);
        g.lineWidth=.065;g.strokeStyle='rgba(5,9,10,.58)';g.shadowBlur=5;g.shadowColor='#060809';g.stroke();
        const t=new CanvasTexture(c);t.anisotropy=4;return t;
    },[small]);
    const pad=useMemo(()=>{
        const c=document.createElement('canvas');c.width=128;c.height=128;
        const g=c.getContext('2d')!, v=g.createRadialGradient(64,64,4,64,64,63);
        v.addColorStop(0,'rgba(0,0,0,1)');v.addColorStop(.55,'rgba(0,0,0,.71)');v.addColorStop(1,'rgba(0,0,0,0)');
        g.fillStyle=v;g.fillRect(0,0,128,128);return new CanvasTexture(c);
    },[]);
    useEffect(()=>()=>map.dispose(),[map]);
    useEffect(()=>()=>pad.dispose(),[pad]);
    return <>
        <mesh position={[0,-1.304,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[10.24,5.12]}/><meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false}/></mesh>
        <mesh position={[.02,-1.285,.02]} rotation={[-Math.PI/2,0,-.31]}><planeGeometry args={[3.04,1.18]}/><meshBasicMaterial map={pad} transparent depthWrite={false} toneMapped={false}/></mesh>
    </>;
}

function Tokens(){
    const stamp=useMemo(()=>{
        const c=document.createElement('canvas');c.width=c.height=128;
        const g=c.getContext('2d')!;
        g.fillStyle='#aaa';g.fillRect(0,0,128,128);
        for(const r of [57,50,21]){
            g.beginPath();g.arc(64,64,r,0,Math.PI*2);
            g.lineWidth=5;g.strokeStyle=r===50?'#555':'#eee';g.stroke();
        }
        g.setLineDash([3,4]);g.lineWidth=4;g.strokeStyle='#666';
        g.beginPath();g.arc(64,64,41,0,Math.PI*2);g.stroke();
        return new CanvasTexture(c);
    },[]);
    useEffect(()=>()=>stamp.dispose(),[stamp]);
    return <>{tokens.map(([x,z,rad],i)=><mesh key={i} position={[x,-1.294,z]}>
        <cylinderGeometry args={[rad,rad,.027,32]} />
        <meshStandardMaterial map={stamp} bumpMap={stamp} bumpScale={.006} color={i===1?'#aaa48c':'#ba884a'} metalness={.77} roughness={.43}/>
    </mesh>)}</>;
}
function Desk() {
    return <>
        <Plate p={[0,-1.51,-.45]} s={[21,.37,8.1]} color="#354740" metal={.48}/>
        <Surface p={[0,-1.308,-.36]} s={[9.8,7.9]} r={[-Math.PI/2,0,0]} tint="#cbcbbd"/>
        {[-1,1].map(k=><Surface key={k} p={[k*7.72,-1.310,-.36]} s={[5.61,7.9]} r={[-Math.PI/2,0,k>0?Math.PI:0]} tint="#a7ada3"/>)}
        <Fasteners plane="desk"/>
        <Plate p={[0,-1.57,3.62]} s={[21,.30,.15]} color="#9b6848" />
        <Plate p={[0,-1.78,3.65]} s={[21,.16,.20]} color="#242e2b" />
        <Plate p={[0,-1.30,-2.12]} s={[19,.12,.15]} color="#34443d" />
        {/* A dark vulcanized rubber pad: the player sits on it, not in empty space. */}
        <Surface p={[0,-1.291,.04]} s={[2.42,1.64]} kind="rubber" r={[-Math.PI/2,0,0]}/>
        <Grounding/>
        {/* Honest scale cues in the foreground: transit stub, pocket change and jack. */}
        <Badge kind="ticket" p={[-1.86,-1.298,1.15]} size={[1.33,.45]} r={[-Math.PI/2,0,-.18]} />
        <Badge kind="card" p={[2.5,-1.297,1.05]} size={[1.21,.42]} r={[-Math.PI/2,0,.27]} />
        <Tokens/>
        <Cable pts={lead} color="#282b25" radius={.027}/>
        <group position={[2.61,-1.245,1.72]} rotation={[0,-.1,Math.PI/2]}>
            <mesh><cylinderGeometry args={[.052,.052,.25,12]} /><meshStandardMaterial color="#333731"/></mesh>
            <mesh position={[0,-.19,0]}><cylinderGeometry args={[.025,.025,.17,12]} /><meshStandardMaterial color="#c6a261" metalness={.85} roughness={.32}/></mesh>
        </group>
    </>;
}

// A set of slotted captive pressure fasteners uses three draw calls irrespective of count.
function Fasteners({plane}:{plane:'desk'|'frame'}){
    const heads=useRef<InstancedMesh>(null), recess=useRef<InstancedMesh>(null),slots=useRef<InstancedMesh>(null);
    const fasteners=useMemo(()=>{
        const out:{x:number;y:number;z:number;r:number;w:number}[]=[];
        if(plane==='frame'){
            for(let i=-6;i<=6;i++){const x=i*.88;
                out.push({x,y:.127,z:-3.95,r:i*.93,w:.033});
                if(Math.abs(i)%2===0)out.push({x:x+.16,y:-.35,z:-3.417,r:i*.79,w:.027});
            }
            for(const k of [-1,1]) for(let i=0;i<5;i++)out.push({x:k*6.44,y:1.24+i*.63,z:-3.96,r:i*.7,w:.041});
        } else {
            for(const x of [-4.81,4.81]) for(const z of [-1.72,-.55,.62,1.79,2.96]) out.push({x,y:-1.304,z,r:z*1.13,w:.047});
            for(const x of [-3.55,-1.9,1.9,3.55])out.push({x,y:-1.304,z:2.82,r:x*1.13,w:.043});
        }return out;
    },[plane]);
    useLayoutEffect(()=>{
        if(!heads.current||!slots.current||!recess.current)return;
        const o=new Object3D(), surface=plane==='desk'?0:Math.PI/2;
        fasteners.forEach(({x,y,z,r,w},i)=>{
            o.rotation.set(surface,0,0);o.position.set(x,y,z);o.scale.set(w*1.19,.008,w*1.19);o.updateMatrix();recess.current!.setMatrixAt(i,o.matrix);
            const dy=plane==='desk'?.007:0,dz=plane==='desk'?0:.007;
            o.position.set(x,y+dy,z+dz);o.scale.set(w,.012,w);o.updateMatrix();heads.current!.setMatrixAt(i,o.matrix);
            o.position.set(x,y+dy*2,z+dz*2);o.scale.set(w*1.32,.002,w*.22);
            o.quaternion.setFromEuler(new Euler(surface,0,0)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),r));
            o.updateMatrix(); slots.current!.setMatrixAt(i,o.matrix);
        });
        [heads,recess,slots].forEach(r=>{r.current!.instanceMatrix.needsUpdate=true;r.current!.computeBoundingSphere();});
    },[fasteners,plane]);
    return <><instancedMesh ref={recess} args={[undefined,undefined,fasteners.length]}><cylinderGeometry args={[1,1,1,12]}/><meshStandardMaterial color="#272520" roughness={.89}/></instancedMesh>
        <instancedMesh ref={heads} args={[undefined,undefined,fasteners.length]}><cylinderGeometry args={[.85,1,1,12]}/><meshStandardMaterial color="#a99d84" metalness={.75} roughness={.48}/></instancedMesh>
        <instancedMesh ref={slots} args={[undefined,undefined,fasteners.length]}><boxGeometry/><meshStandardMaterial color="#22251f" roughness={.97}/></instancedMesh></>;
}
function Harness(){
    // Grounded on the cabinet face: two hydraulic lines cross an actual clamped union.
    const pts:XYZ[]=[[-5.95,-.33,-3.13],[-5.67,-.48,-3.08],[-5.25,-.84,-3.13],[-4.87,-.95,-3.16],[-4.45,-.94,-3.18]];
    return <group>
        <Cable pts={pts} radius={.035} color="#252922"/>
        <Cable pts={pts.map(([x,y,z])=>[x,y-.085,z-.014] as XYZ)} radius={.028} color="#63503c"/>
        {[-.94,-1.025].map((y,i)=><group key={y} position={[-4.36,y,-3.17]} rotation={[0,0,Math.PI/2]}>
            <mesh><cylinderGeometry args={[.063,.063,.245,6]}/><meshStandardMaterial metalness={.78} roughness={.49} color={i?'#89745a':'#8c8c79'}/></mesh>
            <mesh position={[0,-.15,0]}><cylinderGeometry args={[.049,.049,.06,12]}/><meshStandardMaterial color="#42463b" metalness={.55}/></mesh>
        </group>)}
    </group>;
}
function ViewportGlazing(){
    const map=useMemo(()=>{
        const c=document.createElement('canvas');c.width=1024;c.height=384;
        const g=c.getContext('2d')!;let seed=47017;
        const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
        // Only the perimeter catches the grazing sun. Never paint a grey veil across space.
        const edge=g.createLinearGradient(0,292,0,374);
        edge.addColorStop(0,'rgba(133,160,152,0)');edge.addColorStop(.79,'rgba(133,160,152,.048)');edge.addColorStop(1,'rgba(159,181,171,.21)');
        g.fillStyle=edge;g.fillRect(0,0,1024,384);
        // Soft reflections of the reading strip and the amber beacon in the
        // outboard panes. Keep the middle clear, including the phone crop.
        for(const side of [0,1024]){
            const rim=g.createLinearGradient(side,0,side===0?164:860,0);
            rim.addColorStop(0,'rgba(161,191,202,.23)');
            rim.addColorStop(.4,'rgba(119,157,175,.055)');
            rim.addColorStop(1,'rgba(69,104,125,0)');
            g.fillStyle=rim;g.fillRect(0,0,1024,384);
        }
        g.save();
        g.translate(36,174);g.rotate(-.18);g.scale(1,.105);
        const glint=g.createRadialGradient(0,0,0,0,0,126);
        glint.addColorStop(0,'rgba(255,226,181,.10)');
        glint.addColorStop(1,'rgba(255,226,181,0)');
        g.fillStyle=glint;g.fillRect(-126,-126,252,252);
        g.restore();
        const amber=g.createRadialGradient(964,371,1,964,371,40);
        amber.addColorStop(0,'rgba(255,147,59,.12)');
        amber.addColorStop(1,'rgba(241,133,53,0)');
        g.fillStyle=amber;g.fillRect(902,304,122,80);
        for(let i=0;i<410;i++){
            const x=rand()*1024,y=rand()*384, border=Math.min(y,384-y,x/2,(1024-x)/2);
            if(border>33 && rand()>.05)continue;
            g.beginPath();g.strokeStyle='rgba(183,182,154,'+(.025+.11*rand())+')';g.lineWidth=.34+rand()*.49;
            g.moveTo(x,y);g.lineTo(x+1+rand()*8,y-rand()*2);g.stroke();
        }
        const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;return t;
    },[]);
    useEffect(()=>()=>map.dispose(),[map]);
    return <mesh position={[0,2.49,-4.53]}><planeGeometry args={[12.42,4.19]}/><meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false}/></mesh>;
}
function Bulkhead() {
    return <>
        {/* Distinct aperture/pressure gasket/lip layers; the star plate sits metres beyond. */}
        <Ring outer={[27,13]} inner={[12.8,4.55]} depth={.49} z={-4.75} y={2.49} color="#405952" cut={.92}/>
        <Ring outer={[13.25,4.98]} inner={[12.64,4.47]} depth={.18} z={-4.17} y={2.49} color="#9d825d" cut={.86}/>
        <Ring outer={[12.68,4.51]} inner={[12.35,4.18]} depth={.18} z={-4.33} y={2.49} color="#202521" cut={.80}/>
        <Ring outer={[12.34,4.21]} inner={[12.18,4.03]} depth={.15} z={-4.50} y={2.49} color="#8f9a99" cut={.71}/>
        {/* Orange structural ribs, tapered sill and inset cabinets below the window. */}
        <Plate p={[0,-.11,-3.95]} s={[17,.27,1.05]} color="#555f52" />
        <Plate p={[0,-.26,-3.41]} s={[18,.12,.18]} color="#302f26" />
        <Plate p={[0,-.28,-3.31]} s={[18,.047,.08]} color="#9d6242"/>
        <Plate p={[0,-.80,-3.77]} s={[22,.94,.65]} color="#2d4441"/>
        <Fasteners plane="frame"/><ViewportGlazing/>
        {[-6.06,-2.98,.10,3.18,6.26].map((x,i)=><group key={x} position={[x,-.77,-3.40]}>
            <Plate p={[0,0,0]} s={[3.02,.86,.09]} color="#252a26"/>
            <Surface p={[0,0,.049]} s={[2.97,.81]} kind={i===1||i===3?'paint':'cover'} tint={i===2?'#d3d7cb':'#ccc3af'}/>
        </group>)}
        <Badge kind="plate" p={[-2.9,-.78,-3.331]} size={[1.72,.56]} />
        <group position={[2.63,-.62,-3.29]}>
            <Plate p={[0,0,0]} s={[1.66,.69,.18]} color="#273631" />
            <Plate p={[0,0,.090]} s={[1.61,.63,.083]} color="#958c70" metal={.86} rough={.39}/>
            <Plate p={[0,0,.131]} s={[1.50,.54,.031]} color="#252922"/>
            <Badge kind="gauge" p={[0,0,.151]} size={[1.45,.475]} />
        </group>
        <group position={[-5.4,.14,-3.18]}>
            <Plate p={[0,0,0]} s={[1.9,.38,.25]} color="#32433a" />
            {[-.71,-.5,-.29,-.08,.13].map(x=><Plate key={x} p={[x,0,.139]} s={[.09,.17,.042]} color="#202825" />)}
            <Lamp p={[.52,0,.144]} s={[.20,.065,.035]} color="#ed9d52"/>
        </group>
        {[-1,1].map(sign=><group key={sign}>
            <Plate p={[sign*7.28,1.7,-3.52]} s={[.45,7.4,.95]} color="#956449" r={[0,0,-sign*.17]} />
            <Plate p={[sign*7.0,1.65,-2.97]} s={[.085,7.3,.12]} color="#303f39" r={[0,0,-sign*.17]} />
        </group>)}
        {/* Reading lamp under the arch: enamel housing, warm diffuser and mounting clamps. */}
        <group position={[-3.35,4.31,-3.42]} rotation={[0,0,-.012]}>
            <Plate p={[0,0,0]} s={[3.12,.27,.54]} color="#374943" />
            <Plate p={[0,-.06,.28]} s={[2.78,.16,.07]} color="#8d795d" />
            <Lamp p={[0,-.07,.32]} s={[2.61,.09,.045]} color="#ffdda4" />
            {[-1.18,1.18].map(x=><Plate key={x} p={[x,.01,.32]} s={[.078,.23,.055]} color="#3e4940" />)}
        </group>
        {/* The headset hangs from a real hook behind its steel band. */}
        <Plate p={[-4.13,-.22,-1.33]} s={[.075,2.14,.085]} color="#676d5a" metal={.7}/>
        <Plate p={[-4.13,.831,-1.19]} s={[.10,.074,.36]} color="#797b69" metal={.7}/>
        <Plate p={[-4.13,-1.28,-1.33]} s={[.61,.06,.48]} color="#4e564b"/>
        <Headphones/><Harness/>
        <Badge kind="note" p={[-.97,-.81,-3.34]} size={[.64,.23]} r={[0,0,-.08]}/>
        {/* Low, narrow docking beacon on the far right, not another HUD. */}
        <group position={[5.10, .0,-2.95]}>
            <Plate p={[0,0,0]} s={[.78,.28,.56]} color="#333d35"/>
            <mesh position={[0,.158,0]}><cylinderGeometry args={[.196,.22,.10,24]}/><meshStandardMaterial metalness={.68} roughness={.43} color="#74664e"/></mesh>
            <mesh position={[0,.219,0]} scale={[1,.83,1]}><sphereGeometry args={[.153,24,12,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color="#a96928" emissive="#a45e24" emissiveIntensity={.14} metalness={.23} roughness={.24}/></mesh>
            {[0,Math.PI/2].map(a=><mesh key={a} position={[0,.216,0]} rotation={[0,a,0]}><torusGeometry args={[.167,.011,6,20,Math.PI]}/><meshStandardMaterial color="#8a8b7b" metalness={.85} roughness={.47}/></mesh>)}
        </group>
    </>;
}

export function MilanoCabin() {
    const portrait=useThree(s=>s.size.width<720 && s.size.height>s.size.width);
    const sky=useTexture(import.meta.env.BASE_URL+'milano/porthole.webp');
    sky.colorSpace=SRGBColorSpace;sky.anisotropy=4;
    return <group>
        <mesh position={[portrait?2.07:1.71,portrait?1.62:1.53,-8]}><planeGeometry args={[25.7,12.85]} /><meshBasicMaterial map={sky} fog={false} toneMapped={false} side={DoubleSide}/></mesh>
        <Bulkhead/>
        <Desk/>
    </group>;
}
