import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useCursor, useTexture } from '@react-three/drei';
import { Group, MathUtils, SRGBColorSpace } from 'three';
import { Mixtape, usePlayerStore } from '../../store/usePlayerStore';
import { Cassette } from './Cassette';

function TapeDock({tape,index,compact}: {tape:Mixtape;index:number;compact:boolean}) {
    const cradle=useTexture(import.meta.env.BASE_URL+'milano/cradle.webp');cradle.colorSpace=SRGBColorSpace;
    const side = index === 0 ? -1 : 1;
    const selected = usePlayerStore(s=>s.currentMixtape?.id === tape.id);
    const cassette = useRef<Group>(null);
    const [over, setOver] = useState(false);
    useCursor(over);
    useEffect(()=>{if(selected) setOver(false);},[selected]);
    const fraction = useRef(selected?0:1);
    const lastSelection=useRef(selected);
    useFrame((frame,delta)=>{
        if(!cassette.current) return;
        // The first demand frame may include minutes spent idle.
        const elapsed=selected===lastSelection.current ? Math.min(delta,.12) : 0;
        lastSelection.current=selected;
        const f = fraction.current = MathUtils.damp(fraction.current,selected?0:1,11,elapsed);
        if(Math.abs(f-(selected?0:1))>.001) frame.invalidate();
        cassette.current.visible = f>.018;
        cassette.current.scale.setScalar(f);
        cassette.current.position.set((1-f)*-side*.56,.60+(1-f)*.68+(over ? .045 : 0),.005+(1-f)*.19);
        cassette.current.rotation.z = -side*(1-f)*.26;
    });
    const k = compact ? .70 : 1;
    return <group position={[side*(compact?1.47:2.8),-1.305,compact ? -.42 : 0]} scale={k} rotation-y={-side*(compact ? .24 : .14)}>
        <group rotation-x={-.19} ref={cassette} position-y={.60}
            onPointerOver={e=>{e.stopPropagation();if(!selected)setOver(true)}} onPointerOut={()=>setOver(false)}
            onClick={e=>{if(e.delta>5 || selected)return;e.stopPropagation();usePlayerStore.getState().loadMixtape(tape)}}>
            <Cassette title={tape.title} color={tape.color} side="A"/>
        </group>
        <mesh position={[0,.044,-.026]} castShadow receiveShadow>
            <boxGeometry args={[1.87,.085,.52]}/><meshStandardMaterial color="#444441" metalness={.56} roughness={.63}/>
        </mesh>
        <mesh position={[0,.108,.184]}><boxGeometry args={[1.87,.13,.064]}/><meshStandardMaterial map={cradle} bumpMap={cradle} bumpScale={.003} metalness={.48} roughness={.57}/></mesh>
        <mesh position={[0,.092,.219]}><boxGeometry args={[1.48,.022,.003]}/><meshStandardMaterial color={tape.color} roughness={.75}/></mesh>
    </group>
}
export function MixtapeShelf3D(){
    const tapes=usePlayerStore(s=>s.mixtapes);
    const compact=useThree(s=>s.size.width<720);
    return <group>{tapes.slice(0,2).map((tape,i)=><TapeDock key={tape.id} tape={tape} index={i} compact={compact}/>)}</group>;
}
