import { Component, type PropsWithChildren, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PresentationControls, Environment } from '@react-three/drei';
import { ACESFilmicToneMapping, PerspectiveCamera, Mesh, DirectionalLight } from 'three';
import { Walkman } from './Walkman';
import { MixtapeShelf3D } from './MixtapeShelf3D';
import { MilanoCabin } from './cabin/MilanoCabin';

import { usePlayerStore } from '../../store/usePlayerStore';

function CrewSeat({onReady}:{onReady:()=>void}) {
    const { camera, size, scene } = useThree();
    useLayoutEffect(() => {
        if (!(camera instanceof PerspectiveCamera)) return;
        const portrait = size.width < 720 && size.height > size.width;
        camera.position.set(portrait ? .09 : .22, portrait ? 1.36 : 1.95, portrait ? 7.05 : 7.8);
        camera.lookAt(0, portrait ? .10 : .20, 0);
        // A narrow phone should still frame the tape deck between the controls.
        camera.fov = portrait ? 48 : 39;
        camera.updateProjectionMatrix();
    },[camera,size.width,size.height]);
    useLayoutEffect(()=>{scene.traverse(o=>{if(o instanceof Mesh && o.material && !Array.isArray(o.material) && o.material.isMeshStandardMaterial && !o.material.transparent){o.castShadow=true; o.receiveShadow=true;}});},[scene]);
    const frame = useRef(0);
    useFrame((state)=>{
        if(++frame.current===2) onReady();
        else if(frame.current<2) state.invalidate();
    });
    return null;
}

function KeyLight() {
    const key = useRef<DirectionalLight>(null);
    const gl=useThree(s=>s.gl);
    const invalidate=useThree(s=>s.invalidate);
    const layout=useThree(s=>s.size.width);
    const last = useRef(-1);
    const dirtyUntil=useRef(0);
    useLayoutEffect(()=>{
        const mark = () => { dirtyUntil.current=performance.now()+1650; invalidate(); };
        const events=['pointerdown','pointermove','pointerup','pointerout','pointercancel'] as const;
        events.forEach(e=>gl.domElement.addEventListener(e,mark));
        const unsubscribe=usePlayerStore.subscribe((s,prev)=>{
            if(s.currentMixtape!==prev.currentMixtape || s.currentSide!==prev.currentSide) mark();
            else if(s.motorRunning!==prev.motorRunning || s.isPlaying!==prev.isPlaying || s.seekRequest!==prev.seekRequest || s.currentTrack!==prev.currentTrack || s.currentTime!==prev.currentTime) invalidate();
        });
        mark();
        return ()=>{events.forEach(e=>gl.domElement.removeEventListener(e,mark));unsubscribe();};
    },[gl,layout,invalidate]);
    useFrame(()=>{
        const now=performance.now(),l=key.current;
        // The desk is static at rest. Don't draw a second full render on idle frames.
        if(l && (last.current<0 || (now<dirtyUntil.current && now-last.current>110))){
            l.shadow.needsUpdate=true;
            last.current=now;
        }
    });
    return <directionalLight ref={key} position={[-3.48,5.1,-2.24]} color="#ffead0" intensity={2.26} castShadow
        shadow-autoUpdate={false} shadow-mapSize={[1024,1024]} shadow-bias={-.0004} shadow-normalBias={.016}
        shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={5} shadow-camera-bottom={-4}/>;
}

class StageBoundary extends Component<PropsWithChildren,{failed:boolean}> {
    state={failed:false};
    static getDerivedStateFromError(){return {failed:true};}
    render(){
        return this.state.failed ? <span className="milano-scene-alternative">Static cabin view. Tape box and playback controls are available.</span> : this.props.children;
    }
}

export function Scene() {
    const [painted,setPainted]=useState(false);
    const ready=useCallback(()=>setPainted(true),[]);
    return <>
    <picture className="milano-stage-poster" aria-hidden="true">
        <source media="(max-width:719px) and (orientation:portrait)" srcSet={import.meta.env.BASE_URL+'milano/cabin-mobile.webp'}/>
        <img src={import.meta.env.BASE_URL+'milano/cabin-desktop.webp'} alt=""/>
    </picture>
    <StageBoundary><Canvas frameloop="demand" style={{opacity:painted?1:0}} shadows dpr={[1,1.45]} camera={{position:[.22,1.95,7.8],fov:39,near:.15,far:52}}
        gl={{alpha:false,antialias:true,powerPreference:'high-performance',toneMapping:ACESFilmicToneMapping,toneMappingExposure:.94}}
        fallback={<span className="milano-scene-alternative">Milano listening room · use the player controls below.</span>}>
        <CrewSeat onReady={ready}/>
        <color attach="background" args={['#132325']}/>
        <hemisphereLight args={['#ced8dd','#594538',.46]}/>
        <KeyLight/>
        <directionalLight position={[3.2,2.9,4.3]} color="#c3ddf4" intensity={1.29}/>
        <pointLight position={[-1.48,1.55,2.78]} color="#ffe0bf" intensity={24} distance={8}/>
        {/* Reflected light from the sunlit limb falls off across the sill. */}
        <pointLight position={[-2.12,1.47,-3.06]} color="#ffd49f" intensity={6.8} distance={5.8}/>
        <Environment files={import.meta.env.BASE_URL+'venice_sunset_1k.hdr'} environmentIntensity={.45}/>
        <MilanoCabin/>
        <PresentationControls snap config={{mass:.5,tension:175,friction:30}} rotation={[0,-.31,0]} polar={[-.08,.10]} azimuth={[-.48,.40]}>
            <Walkman />
        </PresentationControls>
        <MixtapeShelf3D />
    </Canvas></StageBoundary></>;
}
