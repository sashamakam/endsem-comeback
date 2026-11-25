'use client';
import {useEffect,useRef,useState} from 'react';

export default function OrbitScene(){
 const host=useRef<HTMLDivElement>(null),[ready,setReady]=useState(false);
 useEffect(()=>{
  let disposed=false,cleanup=()=>{};
  void (async()=>{try{
   const T=await import('three');if(disposed||!host.current)return;
   const el=host.current,reduced=matchMedia('(prefers-reduced-motion: reduce)');
   const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0x000000,0);
   renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.45;
   el.appendChild(renderer.domElement);
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.1,50);
   camera.position.set(0,.4,8.7);
   const group=new T.Group();group.rotation.set(.25,0,-.25);scene.add(group);
   let frame=0,visible=true,contextLost=false,last=0,elapsed=0,rx=0,ry=0;
   let observer:ResizeObserver|undefined,intersection:IntersectionObserver|undefined;
   // Register cleanup before creating geometry, so partial WebGL failures also release it.
   cleanup=()=>{
    observer?.disconnect();intersection?.disconnect();cancelAnimationFrame(frame);
    el.removeEventListener('pointermove',pointer);el.removeEventListener('pointerleave',leave);
    document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',motionChange);
    renderer.domElement.removeEventListener('webglcontextlost',lost);renderer.domElement.removeEventListener('webglcontextrestored',restored);
    const geometries=new Set<import('three').BufferGeometry>(),materials=new Set<import('three').Material>();
    scene.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));}});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove();
   };
   scene.add(new T.HemisphereLight(0xe4efff,0x091b4b,3));
   const key=new T.DirectionalLight(0xffffff,5);key.position.set(-4,5,4);scene.add(key);
   const rim=new T.DirectionalLight(0x4d8dff,7);rim.position.set(4,-1,1);scene.add(rim);
   const back=new T.DirectionalLight(0x99dfff,4);back.position.set(-2,-3,-3);scene.add(back);
   const silver=new T.MeshPhysicalMaterial({color:0xb8c9ee,metalness:.92,roughness:.19,clearcoat:1,clearcoatRoughness:.1});
   const blue=new T.MeshPhysicalMaterial({color:0x3e7ce5,metalness:.72,roughness:.23,clearcoat:1});
   const core=new T.Mesh(new T.TorusKnotGeometry(.72,.28,128,20,2,3),silver);group.add(core);
   const moons:{moon:import('three').Mesh;radius:number;phase:number;speed:number}[]=[];
   for(let i=0;i<3;i++){
    const orbit=new T.Group();orbit.rotation.set(.8+i*.7,.4+i*.9,i*.7);group.add(orbit);
    const radius=1.55+i*.12;
    orbit.add(new T.Mesh(new T.TorusGeometry(radius,.025,10,112),i===1?blue:silver));
    const moon=new T.Mesh(new T.SphereGeometry(i===1?.15:.10,20,16),i===1?silver:blue);orbit.add(moon);
    moons.push({moon,radius,phase:i*2.1,speed:.24+i*.07});
   }
   const stars=new T.Group();group.add(stars);
   for(let i=0;i<10;i++){const m=new T.Mesh(new T.OctahedronGeometry(.025+(i%3)*.01),blue);m.position.set(Math.sin(i*2.4)*2.3,Math.cos(i*1.8)*1.8,Math.sin(i)*.8);stars.add(m);}
   function render(time:number){
    frame=0;if(disposed||!visible||document.hidden||contextLost)return;
    const delta=last?Math.min((time-last)/1000,.05):0;last=time;
    if(!reduced.matches)elapsed+=delta;
    const intro=reduced.matches?1:1-Math.pow(1-Math.min(1,elapsed/1.6),3);
    group.scale.setScalar(.65+.35*intro);camera.position.z=8.7+(1-intro)*3;
    const ease=1-Math.exp(-delta*6);
    group.rotation.y=reduced.matches?0:group.rotation.y+(ry-group.rotation.y)*ease;
    group.rotation.x=reduced.matches?.25:group.rotation.x+(.25+rx-group.rotation.x)*ease;
    group.rotation.z=-.25-(1-intro)*.4;
    core.rotation.set(0,reduced.matches?0:elapsed*.24,reduced.matches?0:elapsed*.06);
    group.position.y=reduced.matches?0:Math.sin(elapsed*.7)*.09;
    stars.rotation.y=reduced.matches?0:elapsed*.06;
    moons.forEach(({moon,radius,phase,speed})=>{const angle=phase+(reduced.matches?0:elapsed*speed);moon.position.set(Math.cos(angle)*radius,Math.sin(angle)*radius,0);});
    renderer.render(scene,camera);if(!reduced.matches)frame=requestAnimationFrame(render);
   }
   function start(){if(!frame&&!disposed&&visible&&!document.hidden&&!contextLost)frame=requestAnimationFrame(render);}
   function stop(){cancelAnimationFrame(frame);frame=0;last=0;}
   function resize(){const w=el.clientWidth,h=el.clientHeight;if(w&&h){renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();start();}}
   function pointer(e:PointerEvent){if(reduced.matches||e.pointerType==='touch')return;const r=el.getBoundingClientRect();if(!r.width||!r.height)return;ry=((e.clientX-r.left)/r.width-.5)*.8;rx=((e.clientY-r.top)/r.height-.5)*.45;start();}
   function leave(){rx=0;ry=0;}
   function visibility(){if(document.hidden)stop();else start();}
   function motionChange(){stop();start();}
   function lost(e:Event){e.preventDefault();contextLost=true;stop();if(!disposed)setReady(false);}
   function restored(){contextLost=false;if(!disposed){setReady(true);resize();}}
   observer=new ResizeObserver(resize);observer.observe(el);
   intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)start();else stop();});intersection.observe(el);
   el.addEventListener('pointermove',pointer);el.addEventListener('pointerleave',leave);
   document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',motionChange);
   renderer.domElement.addEventListener('webglcontextlost',lost);renderer.domElement.addEventListener('webglcontextrestored',restored);
   resize();setReady(true);
  }catch{cleanup();cleanup=()=>{};if(!disposed)setReady(false);}})();
  return()=>{disposed=true;cleanup();};
 },[]);
 return <div className={'orbit-scene '+(ready?'is-ready':'')} role="img" aria-label="A silver orbital sculpture with blue satellites"><div className="orbit-glow"/><div className="orbit-fallback" aria-hidden="true"><i/><i/><i/><span/></div><div className="orbit-canvas" ref={host}/></div>;
}
