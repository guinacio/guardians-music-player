import { BufferGeometry, Mesh } from 'three';

export type Action = 'play' | 'next' | 'previous' | 'eject';
export type Keys = Partial<Record<Action, Mesh>>;

// Four moving pieces plus the fixed volume rollers share one indexed draw mesh
// in the source asset. Repartition indices only: attributes, UVs and PBR maps
// stay shared, preserving the original bevels, ridges and wear.
export function separateTransport(original: Mesh): {keys:Keys; geometries:BufferGeometry[]} {
    const keys:Keys = {}, geometries:BufferGeometry[] = [];
    const geo = original.geometry, index = geo.index, positions = geo.getAttribute('position');
    if (!index || !positions || !original.parent) return { keys,geometries };
    const regions:Record<Action|'fixed',number[]> = {play:[],next:[],previous:[],eject:[],fixed:[]};
    for(let i=0;i<index.count;i+=3) {
        const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
        const y=(positions.getY(a)+positions.getY(b)+positions.getY(c))/3;
        const z=(positions.getZ(a)+positions.getZ(b)+positions.getZ(c))/3;
        const key = y<0?'fixed':z>10?'eject':y<93?'play':y<134?'next':'previous';
        regions[key].push(a,b,c);
    }
    for(const [key, indices] of Object.entries(regions)) {
        if(!indices.length)continue;
        const g=new BufferGeometry(); for(const name of Object.keys(geo.attributes))g.setAttribute(name,geo.getAttribute(name));
        g.setIndex(indices); g.computeBoundingSphere(); g.computeBoundingBox(); geometries.push(g);
        const mesh=new Mesh(g,original.material); mesh.name='Transport_'+key;
        mesh.position.copy(original.position);mesh.quaternion.copy(original.quaternion);mesh.scale.copy(original.scale);
        original.parent.add(mesh);
        if(key!=='fixed'){ mesh.userData.transport=key;keys[key as Action]=mesh; }
    }
    // Remove, not just hide: raycasting a hidden Object3D can still hit it.
    original.removeFromParent();
    return {keys,geometries};
}
