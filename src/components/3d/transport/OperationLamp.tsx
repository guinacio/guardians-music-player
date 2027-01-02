import { useEffect, useMemo } from 'react';
import { AdditiveBlending, CanvasTexture } from 'three';
import { usePlayerStore } from '../../../store/usePlayerStore';

// In this GLB, the actual circular OPERATION opening is part of the blue
// top plate, behind headphone jack B and just inboard of the silver trim.
// Its rim is at y=288.8 in the original "Final" assembly coordinates.
export function OperationLamp() {
    const on = usePlayerStore(state => state.motorRunning);
    const haze = useMemo(() => {
        const canvas=document.createElement('canvas'); canvas.width=canvas.height=32;
        const ctx=canvas.getContext('2d')!;
        const grad=ctx.createRadialGradient(16,16,0,16,16,16);
        grad.addColorStop(0,'rgba(255,36,45,.53)'); grad.addColorStop(.25,'rgba(233,15,26,.35)');
        grad.addColorStop(.57,'rgba(197,8,14,.1)'); grad.addColorStop(1,'rgba(155,4,9,0)');
        ctx.fillStyle=grad;ctx.fillRect(0,0,32,32);
        return new CanvasTexture(canvas);
    },[]);
    useEffect(()=>()=>haze.dispose(),[haze]);
    return <group name="OPERATION" position={[117.7,288.7,-76.3]}>
        <mesh scale={[5.1,2.7,5.1]}>
            <sphereGeometry args={[1,16,8,0,Math.PI*2,0,Math.PI/2]}/>
            <meshStandardMaterial color={on?'#550b16':'#420e0d'} emissive="#ec1426"
                toneMapped={false} emissiveIntensity={on?1.05:0} roughness={.29} metalness={.05}/>
        </mesh>
        {/* Small optical halation, not an extra room light or a music visualizer. */}
        {on && <sprite position-y={2.6} scale={[22,16,1]}>
            <spriteMaterial map={haze} blending={AdditiveBlending} transparent depthWrite={false} toneMapped={false}/>
        </sprite>}
    </group>;
}
