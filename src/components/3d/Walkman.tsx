import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, ThreeEvent, useFrame } from '@react-three/fiber';
import { useCursor, useGLTF } from '@react-three/drei';
import { Box3, Group, MathUtils, Mesh, MeshPhysicalMaterial, Object3D, Vector3 } from 'three';
import { type TapeSide, usePlayerStore } from '../../store/usePlayerStore';
import { Action, separateTransport } from './PlayButton';
import { TapeWheel } from './TapeWheel';
import { OperationLamp } from './transport/OperationLamp';
import { caseRock } from './transport/transportMotion';
import { tapePaper } from './transport/tapePaper';

const deckModel = import.meta.env.BASE_URL + 'walkman_tps-l2_sony.glb';
const smooth = (x:number) => x*x*(3-2*x);
function rig(scene:Object3D) {
    const model = scene.clone(true);
    model.updateMatrixWorld(true);
    const center = new Box3().setFromObject(model).getCenter(new Vector3());
    const chassis = model.getObjectByName('Final')!;
    const cassette = chassis.getObjectByName('Cassette')!;
    const cassetteHome=cassette.position.clone();
    const cap = chassis.getObjectByName('Cap')!, glass = chassis.getObjectByName('Glass')!;
    const hinge = new Group(); hinge.name='Cassette door hinge'; hinge.position.set(-120,0,-8);
    chassis.add(hinge); hinge.updateMatrixWorld(true);
    hinge.attach(cap); hinge.attach(glass); hinge.attach(cassette);
    cassetteHome.copy(cassette.position); cassette.visible=false;
    // Thin acrylic over the reels. Keep the glTF scratch, normal and gloss maps,
    // but avoid a full-resolution refraction pass of the whole room every frame.
    const lenses: MeshPhysicalMaterial[] = [];
    glass.traverse(node=>{
        if(!(node instanceof Mesh)) return;
        node.renderOrder=2;
        if(node.material instanceof MeshPhysicalMaterial){
            const lens=node.material.clone();
            lens.opacity*=1-lens.transmission;
            lens.transmission=0;
            lens.depthWrite=false;
            node.material=lens;
            lenses.push(lens);
        }
    });
    [glass,cap].forEach(node=>node.traverse(n=>{n.userData.door=true}));
    const button = chassis.getObjectByName('Button_Button_0') as Mesh;
    const {keys,geometries}=separateTransport(button);
    return {model, chassis, center,hinge,cassette,cassetteHome,keys,geometries,lenses};
}

// The glTF tape keeps its own shell, magnetic ribbon and worn printed art.
// Only the writable strip is overlaid; both faces of the same tape are labelled.
function CartridgeLabels() {
    const current = usePlayerStore(s=>s.currentMixtape);
    const previous = useRef(current);
    if(current) previous.current=current;
    const title=previous.current?.title??'Personal recording';
    const color=previous.current?.color??'#a97855';
    const maps=useMemo(()=>[tapePaper(title,'A',color),tapePaper(title,'B',color)],[title,color]);
    useEffect(()=>()=>maps.forEach(t=>t.dispose()),[maps]);
    return <>{maps.map((map,i)=><group key={i} rotation-y={i*Math.PI}>
        <mesh position={[34,0,11.9]} rotation-z={Math.PI/2}>
            <planeGeometry args={[210,32]}/><meshStandardMaterial map={map} roughness={.93}/>
        </mesh>
    </group>)}</>;
}

type Phase='rest'|'open'|'out'|'turn'|'in'|'close';
export function Walkman() {
    const { scene } = useGLTF(deckModel);
    const deck=useMemo(()=>rig(scene),[scene]);
    useEffect(()=>()=>{deck.geometries.forEach(g=>g.dispose());deck.lenses.forEach(l=>l.dispose());},[deck]);
    const [over,setOver]=useState(false); useCursor(over);
    const animation=useRef({phase:'rest' as Phase, inserted:null as string|null, target:null as string|null, targetSide:'A' as TapeSide, turn:0, openness:0,lift:0});
    const pressed=useRef<Partial<Record<Action,number>>>({});
    const motionPreference=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)'),[]);
    const motor=useRef({phase:0, engagement:0});
    const motorMount=useRef<Group>(null);

    const click=useCallback((event:ThreeEvent<MouseEvent>)=>{
        if(event.delta>5)return;
        const state=usePlayerStore.getState();
        const action:Action|undefined=event.object.userData.transport ?? (event.object.userData.door && state.currentMixtape ? 'eject':undefined);
        if(!action)return;
        event.stopPropagation();
        pressed.current[action]=1;
        ({play:state.togglePlay, previous:state.prevTrack, next:state.nextTrack, eject:state.eject})[action]();
    },[]);
    useFrame((frame,dt)=>{
        let d=Math.min(dt,.14);
        const state=usePlayerStore.getState(), id=state.currentMixtape?.id??null;
        const a=animation.current;
        const side = state.currentSide;
        if(id!==a.target || (id && side!==a.targetSide)) {
            // A demand frame includes the time since the previous draw. Start
            // the new move at the current pose, even after a long idle period.
            d=0;
            a.target=id; a.targetSide=side;
            // Retarget in place: never snap the desk/camera, or let a stale
            // timeout close the door on the next tape.
            if(a.phase==='rest'||a.phase==='close') a.phase='open';
        }
        const reducedMotion=motionPreference.matches;
        if(reducedMotion){
            a.inserted=a.target; a.phase='rest'; a.openness=0;a.lift=0; a.turn=side==='A'?0:1;
        }else if(a.phase==='open'){
            a.openness=Math.min(1,a.openness+d*3.55);
            if(a.openness>=1) a.phase=a.inserted ? 'out':'in';
        }else if(a.phase==='out'){
            a.lift=Math.min(1,a.lift+d*3.25);
            if(a.lift>=1){
                if(a.inserted && a.inserted===a.target)a.phase='turn';
                else {a.inserted=null; a.phase='in';}
            }
        }else if(a.phase==='turn'){
            const end=a.targetSide==='A'?0:1;
            a.turn+=Math.sign(end-a.turn)*Math.min(Math.abs(end-a.turn),d*2.4);
            if(a.turn===end || a.inserted!==a.target)a.phase='in';
        }else if(a.phase==='in'){
            if(!a.inserted && a.target){a.inserted=a.target;a.lift=1;a.turn=a.targetSide==='A'?0:1;}
            if(a.inserted!==a.target){a.phase='out';}
            else if(!a.target){a.lift=0;a.phase='close';}
            else {
                a.lift=Math.max(0,a.lift-d*3.15);
                if(a.lift<=0)a.phase=a.turn!==(a.targetSide==='A'?0:1)?'out':'close';
            }
        }else if(a.phase==='close'){
            a.openness=Math.max(0,a.openness-d*3.3);
            if(a.openness<=0)a.phase='rest';
        }
        deck.hinge.rotation.y=-.65*smooth(a.openness);
        deck.cassette.visible=!!a.inserted;
        const lift=smooth(a.lift);
        deck.cassette.position.copy(deck.cassetteHome);
        deck.cassette.position.y+=lift*108; deck.cassette.position.z+=lift*34;
        deck.cassette.rotation.z=-lift*.09;
        deck.cassette.rotation.y=Math.PI*smooth(a.turn);
        const active=state.motorRunning && a.phase==='rest' && !!a.inserted;
        const m=motor.current;
        m.engagement=reducedMotion?0:MathUtils.damp(m.engagement,active?1:0,active?10:19,d);
        if(m.engagement<.001 && !active){m.engagement=0;m.phase=0;}
        else m.phase+=Math.min(dt,.2)*20;
        if(motorMount.current) motorMount.current.rotation.z=caseRock(m.phase,m.engagement);
        // The static ship sleeps. Keep rendering only for the actual transport,
        // mechanical settling and the door sequence (including on slow GPUs).
        let movingKey=false;
        for(const key of Object.keys(deck.keys) as Action[]) {
            const pulse=Math.max(0,(pressed.current[key]??0)-d*4.6);
            pressed.current[key]=pulse;
            const latched=key==='play' && state.motorRunning ? .53:0;
            const mesh=deck.keys[key]!;
            const target=-5.7*Math.max(latched,pulse);
            mesh.position.x=MathUtils.damp(mesh.position.x,target,24,d);
            movingKey ||= pulse>0 || Math.abs(mesh.position.x-target)>.001;
        }
        if(a.phase!=='rest' || movingKey || m.engagement>0 || (active&&!reducedMotion)) frame.invalidate();
    });
    return <group ref={motorMount} name="Transport motor mount" scale={.005}>
        <group position={[-deck.center.x,-deck.center.y,-deck.center.z]}>
            <primitive object={deck.model} dispose={null} onClick={click}
                onPointerMove={(e:ThreeEvent<PointerEvent>)=>setOver(Boolean(e.object.userData.transport || (e.object.userData.door && usePlayerStore.getState().currentMixtape)))}
                onPointerOut={()=>setOver(false)}/>
            {createPortal(<OperationLamp/>,deck.chassis)}
            {createPortal(<>
                <CartridgeLabels/>
                <TapeWheel position={[6.1,79.1,0]} supply driven scale={101}/>
                <TapeWheel position={[6.1,-82.3,0]} driven scale={106}/>
            </>,deck.cassette)}
        </group>
    </group>;
}
