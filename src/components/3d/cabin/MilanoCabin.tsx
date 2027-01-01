import { useEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { CanvasTexture, ExtrudeGeometry, Path, Shape, SRGBColorSpace, Vector3, CatmullRomCurve3, DoubleSide, Texture } from 'three';

import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useThree } from '@react-three/fiber';
type XYZ = [number, number, number];
type PlateProps = { p: XYZ; s: XYZ; color: string; metal?: number; rough?: number; r?: XYZ };
function Plate({ p, s, color, metal = .35, rough = .55, r = [0, 0, 0] }: PlateProps) {
    const patina=useTexture(import.meta.env.BASE_URL+'milano/enamel.webp');
    const [w,h,d]=s;
    const geom=useMemo(()=>new RoundedBoxGeometry(w,h,d,1,Math.min(.055,w*.15,h*.15,d*.15)),[w,h,d]);
    useEffect(()=>()=>geom.dispose(),[geom]);
    return <mesh position={p} rotation={r} geometry={geom} receiveShadow castShadow><meshStandardMaterial color={color} map={patina} metalness={metal} roughness={rough} /></mesh>;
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
    const geo = useMemo(() => {
        const shape = contour(new Shape(), chamfer(ow,oh,cut));
        shape.holes.push(contour(new Path(), chamfer(iw,ih,Math.min(cut*.86,ih*.24)).reverse()));
        return new ExtrudeGeometry(shape, {depth, bevelEnabled:true, bevelSize:.027, bevelThickness:.024, bevelSegments:1, steps:1, curveSegments:2});
    }, [ow,oh,iw,ih,cut,depth]);
    useEffect(() => () => geo.dispose(), [geo]);
    return <mesh geometry={geo} position={[0,y,z]}><meshStandardMaterial color={color} metalness={metal} roughness={.54} /></mesh>;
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

function Headphones() {
    return <group position={[-4.20,.25,-1.0]} rotation={[.15,.05,-.19]} scale={.89}>
        <mesh position={[0,.18,-.03]}><torusGeometry args={[.60,.022,8,40,Math.PI]} /><meshStandardMaterial color="#bbc0b4" metalness={.85} roughness={.32} /></mesh>
        <mesh position={[0,.18,.025]}><torusGeometry args={[.60,.021,8,40,Math.PI]} /><meshStandardMaterial color="#858c76" metalness={.8} roughness={.39} /></mesh>
        <mesh position={[0,.18,0]} rotation={[0,0,.38]}><torusGeometry args={[.613,.043,8,28,Math.PI-.76]} /><meshStandardMaterial color="#373831" roughness={.9} /></mesh>
        {[-1,1].map(sign=><group key={sign} position={[sign*.59,-.09,0]} rotation={[.02,sign*-.45,sign*.13]}>
            <Plate p={[0,.09,0]} s={[.05,.31,.08]} color="#b1b3a6" metal={.72} />
            <mesh position={[0,-.13,0]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.239,.25,.12,28]} /><meshStandardMaterial color="#393c35" roughness={.65} /></mesh>
            <mesh position={[-sign*.073,-.13,.055]} scale={[.42,1,1]}><sphereGeometry args={[.25,22,14]} /><meshStandardMaterial color="#ce7536" roughness={1} /></mesh>
        </group>)}
        <Cable pts={[[-.62,-.34,.02],[-.82,-.82,-.04],[-.51,-1.17,.09],[.01,-1.13,.60],[.54,-1.29,.61],[.24,-1.48,.75]]} color="#242820" radius={.019} />
    </group>;
}

// A tiny shared falloff texture gives broad contact occlusion even on low-end phones.
function Grounding(){
    const tex=useMemo(()=>{const c=document.createElement('canvas');c.width=128;c.height=128;
        const g=c.getContext('2d')!, v=g.createRadialGradient(64,64,4,64,64,63);
        v.addColorStop(0,'rgba(0,0,0,.95)');v.addColorStop(.33,'rgba(0,0,0,.75)');v.addColorStop(.70,'rgba(0,0,0,.27)');v.addColorStop(1,'rgba(0,0,0,0)');
        g.fillStyle=v;g.fillRect(0,0,128,128);return new CanvasTexture(c);},[]);
    useEffect(()=>()=>tex.dispose(),[tex]);
    const small=useThree(s=>s.size.width<720), dx=small?1.47:2.8, k=small?.7:1, z=small?-.42:0;
    return <>{[[.05,-1.282,.02,3.04,1.42,.78],[0,-1.28,.04,2.21,.70,.85],
        [-dx,-1.293,z,2.7*k,.84*k,.89],[dx,-1.293,z,2.7*k,.84*k,.89],[-4.13,-1.298,-1.32,1.1,.76,.58],
        [2.61,-1.299,1.72,.50,.14,.50]].map(([x,y,z,w,d,a],i)=>
        <mesh key={i} position={[x,y,z]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[w,d]}/><meshBasicMaterial map={tex} transparent opacity={a} depthWrite={false} toneMapped={false}/></mesh>)}</>;
}
function Desk({worktop}:{worktop: Texture}) {
    return <>
        <Plate p={[0,-1.51,-.45]} s={[21,.37,8.1]} color="#354740" metal={.48}/>
        <mesh position={[0,-1.309,-.45]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[21,8.1]} /><meshStandardMaterial map={worktop} roughness={.71} metalness={.22} /></mesh>
        <Plate p={[0,-1.57,3.62]} s={[21,.30,.15]} color="#9b6848" />
        <Plate p={[0,-1.78,3.65]} s={[21,.16,.20]} color="#242e2b" />
        <Plate p={[0,-1.30,-2.12]} s={[19,.12,.15]} color="#34443d" />
        {/* A dark vulcanized rubber pad: the player sits on it, not in empty space. */}
        <mesh position={[0,-1.291,.04]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[2.42,1.64]} /><meshStandardMaterial color="#2b332d" roughness={.95} /></mesh>
        <Grounding/>
        {/* Honest scale cues in the foreground: transit stub, pocket change and jack. */}
        <Badge kind="ticket" p={[-1.86,-1.298,1.15]} size={[1.33,.45]} r={[-Math.PI/2,0,-.18]} />
        <Badge kind="card" p={[2.5,-1.297,1.05]} size={[1.21,.42]} r={[-Math.PI/2,0,.27]} />
        {[[-3.12,1.28,.133],[-3.35,1.23,.106],[-3.19,1.45,.095]].map(([x,z,rad],i)=><mesh key={i} position={[x,-1.288,z]}><cylinderGeometry args={[rad,rad,.027,20]} /><meshStandardMaterial color={i===1?'#aaa48c':'#9b7848'} metalness={.7} roughness={.49} /></mesh>)}
        <Cable pts={[[.84,-1.26,.29],[1.02,-1.25,.83],[1.67,-1.26,1.30],[1.89,-1.26,1.73],[1.25,-1.25,1.91],[.95,-1.26,1.50],[1.40,-1.26,1.26],[1.94,-1.26,1.55],[2.44,-1.26,1.72]]} color="#282b25" radius={.027}/>
        <group position={[2.61,-1.245,1.72]} rotation={[0,-.1,Math.PI/2]}>
            <mesh><cylinderGeometry args={[.052,.052,.25,12]} /><meshStandardMaterial color="#333731"/></mesh>
            <mesh position={[0,-.19,0]}><cylinderGeometry args={[.025,.025,.17,12]} /><meshStandardMaterial color="#c6a261" metalness={.85} roughness={.32}/></mesh>
        </group>
    </>;
}

function Bulkhead() {
    return <>
        {/* Distinct aperture/pressure gasket/lip layers; the star plate sits metres beyond. */}
        <Ring outer={[27,13]} inner={[12.8,4.55]} depth={.49} z={-4.75} y={2.49} color="#405952" cut={.92}/>
        <Ring outer={[13.25,4.98]} inner={[12.64,4.47]} depth={.18} z={-4.17} y={2.49} color="#967554" cut={.86}/>
        <Ring outer={[12.68,4.51]} inner={[12.35,4.18]} depth={.18} z={-4.33} y={2.49} color="#1d2c2d" cut={.80}/>
        <Ring outer={[12.34,4.21]} inner={[12.18,4.03]} depth={.15} z={-4.50} y={2.49} color="#8e9b8d" cut={.71}/>
        {/* Orange structural ribs, tapered sill and inset cabinets below the window. */}
        <Plate p={[0,-.11,-3.95]} s={[17,.27,1.05]} color="#555f52" />
        <Plate p={[0,-.26,-3.41]} s={[18,.12,.18]} color="#302f26" />
        <Plate p={[0,-.28,-3.31]} s={[18,.047,.08]} color="#9d6242"/>
        <Plate p={[0,-.80,-3.77]} s={[22,.94,.65]} color="#2d4441"/>
        {[-7,-4.55,-1.70,1.22,4.19,7.14].map((x,i)=><group key={x} position={[x,-.77,-3.40]}>
            <Plate p={[0,0,0]} s={[2.60,.75,.07]} color={i%2?'#3c5750':'#42574c'} />
            <Plate p={[0,.20,.04]} s={[.48,.048,.03]} color="#858b77" />
        </group>)}
        <Badge kind="plate" p={[-2.9,-.76,-3.335]} size={[1.72,.56]} />
        <group position={[2.63,-.62,-3.29]}>
            <Plate p={[0,0,0]} s={[1.66,.69,.18]} color="#273631" />
            <Badge kind="gauge" p={[0,0,.096]} size={[1.48,.49]} />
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
        <Headphones/>
        <Badge kind="note" p={[-.97,-.81,-3.34]} size={[.64,.23]} r={[0,0,-.08]}/>
        {/* Low, narrow docking beacon on the far right, not another HUD. */}
        <group position={[5.10, .0,-2.95]}>
            <Plate p={[0,0,0]} s={[.78,.28,.56]} color="#333d35"/>
            <mesh position={[0,.20,0]}><cylinderGeometry args={[.17,.22,.25,16]} /><meshStandardMaterial color="#bf752e" emissive="#8c3d10" emissiveIntensity={.34} roughness={.30}/></mesh>
        </group>
    </>;
}

export function MilanoCabin() {
    const [sky, worktop]=useTexture([import.meta.env.BASE_URL+'milano/porthole.webp',import.meta.env.BASE_URL+'milano/worktop.webp']);
    sky.colorSpace=SRGBColorSpace; worktop.colorSpace=SRGBColorSpace; worktop.anisotropy=4;
    return <group>
        <mesh position={[0,1.50,-8]}><planeGeometry args={[23.4,11.7]} /><meshBasicMaterial map={sky} fog={false} toneMapped={false} side={DoubleSide}/></mesh>
        <Bulkhead/>
        <Desk worktop={worktop}/>
    </group>;
}
