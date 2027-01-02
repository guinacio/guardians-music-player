import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, Group, MathUtils, Path, Shape } from 'three';
import { usePlayerStore } from '../../store/usePlayerStore';

interface TapeWheelProps {
    position: [number, number, number];
    supply?: boolean;
    driven?: boolean;
    scale?: number;
}

// One six-tooth moulding rather than six little meshes per hub.
function spindle() {
    const s = new Shape();
    s.absarc(0,0,.128,0,2*Math.PI,false);
    const bore = new Path();
    const n = 48;
    for (let i=0;i<=n;i++) {
        const r = i%8 < 4 ? .073 : .103;
        const a = -2*Math.PI*i/n;
        const x = Math.cos(a)*r, y = Math.sin(a)*r;
        if(i) bore.lineTo(x,y); else bore.moveTo(x,y);
    }
    s.holes.push(bore);
    return s;
}
export function TapeWheel({position, supply=false, driven=false, scale=1}: TapeWheelProps) {
    const hub = useRef<Group>(null);
    const roll = useRef<Group>(null);
    const shape = useMemo(spindle, []);
    const motion=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)'),[]);
    useFrame((_, delta) => {
        if (!driven || !hub.current || !roll.current) return;
        const s = usePlayerStore.getState();
        const p = s.duration ? MathUtils.clamp(s.currentTime/s.duration,0,1) : 0;
        const radius = Math.sqrt(.14*.14 + (supply ? 1-p : p)*(.228*.228-.14*.14));
        roll.current.scale.setScalar(radius/.228);
        if(s.motorRunning && !motion.matches && s.currentMixtape && s.currentTrack)
            hub.current.rotation.z -= Math.min(delta,.08)*.64/radius;
    });
    return <group position={position} scale={scale}>
        <group ref={roll} scale={supply ? 1 : .70}>
            <mesh><circleGeometry args={[.228, 32]}/><meshStandardMaterial color="#674534" roughness={.53} side={DoubleSide}/></mesh>
            <mesh position-z={.002}><ringGeometry args={[.20,.205,32]}/><meshStandardMaterial color="#8d6547" roughness={.8}/></mesh>
        </group>
        {/* The original shell's face is 11 model units above the centre.
            Seat each hub just inside that lip, not deep in the dark spindle well. */}
        <group ref={hub}>
            {(driven ? [1,-1] : [1]).map(face=><group key={face}
                position-z={driven ? (face===1?.102:-.082):.009} rotation-y={face===1?0:Math.PI}>
                <mesh position-z={-.003}><circleGeometry args={[.13,24]}/><meshStandardMaterial color="#28251e"/></mesh>
                <mesh><shapeGeometry args={[shape,12]}/><meshStandardMaterial color="#ebdfc0" roughness={.51}/></mesh>
                {/* One offset registration mark lets the eye follow a turn. */}
                <mesh position={[.105,0,.002]}><planeGeometry args={[.034,.018]}/><meshBasicMaterial color="#795337"/></mesh>
            </group>)}
        </group>
    </group>;
}
