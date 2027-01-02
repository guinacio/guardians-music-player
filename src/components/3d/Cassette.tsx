import { useEffect, useMemo } from 'react';
import { Shape, Path } from 'three';
import { TapeWheel } from './TapeWheel';
import { tapePaper } from './transport/tapePaper';

function rounded(s: Shape | Path, x:number, y:number,w:number,h:number,r:number) {
    s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r);
    s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r);
    s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y);
}
function caseShape() {
    const sh = new Shape(); rounded(sh,-.86,-.54,1.72,1.08,.055);
    const aperture = new Path(); rounded(aperture,-.64,-.31,1.28,.39,.14);
    sh.holes.push(aperture); return sh;
}
function guideShape() {
    const s = new Shape(); s.moveTo(-.61,-.52); s.lineTo(-.50,-.35);
    s.lineTo(.50,-.35); s.lineTo(.61,-.52); s.closePath(); return s;
}
export function Cassette({title,side,color}: {title:string;side:'A'|'B';color:string}) {
    const shell = useMemo(caseShape,[]), guide = useMemo(guideShape,[]);
    const paper = useMemo(()=>tapePaper(title,side,color),[title,side,color]);
    useEffect(()=>()=>paper.dispose(),[paper]);
    return <group>
        <mesh position-z={-.078} castShadow receiveShadow>
            <extrudeGeometry args={[shell,{depth:.14,bevelEnabled:true,bevelSize:.013,bevelThickness:.012,bevelSegments:2,curveSegments:6}]}/>
            <meshStandardMaterial color={side==='A'?'#3b3734':'#343e41'} roughness={.59} metalness={.14}/>
        </mesh>
        <mesh position-z={-.062}><planeGeometry args={[1.45,.77]}/><meshStandardMaterial color="#201d1a"/></mesh>
        <TapeWheel position={[-.355,-.117,-.012]} supply/>
        <TapeWheel position={[.355,-.117,-.012]}/>
        <mesh position={[0,.309,.079]}><planeGeometry args={[1.57,.425]}/><meshStandardMaterial map={paper} roughness={.91}/></mesh>
        <mesh position-z={.081}><shapeGeometry args={[guide]}/><meshStandardMaterial color="#514b45" roughness={.63}/></mesh>
        {[-1,1].flatMap(i=>[-1,1].map(j=><mesh key={i+','+j} position={[i*.775,j*.462,.08]}>
            <circleGeometry args={[.023,10]}/><meshStandardMaterial color="#a59983" metalness={.61} roughness={.4}/>
        </mesh>))}
        {[-1,1].map(i=><mesh key={i} position={[i*.415,-.457,.084]}><circleGeometry args={[.043,12]}/><meshStandardMaterial color="#1c1917"/></mesh>)}
    </group>;
}
