import * as THREE from './vendor/three.module.min.js';

// The contours follow the supplied Qwen mark. Face and bevel have separate finishes.
const contours = [[[377,233],[379,234],[384,244],[385,257],[381,267],[377,271],[376,275],[374,276],[371,283],[369,284],[368,288],[361,295],[350,299],[312,299],[310,305],[308,306],[303,317],[301,318],[294,333],[290,337],[279,359],[274,365],[272,371],[263,382],[250,387],[223,387],[212,383],[206,378],[198,362],[196,361],[193,354],[190,351],[190,347],[189,347],[190,333],[196,321],[198,320],[203,308],[205,307],[208,300],[210,299],[213,291],[215,290],[218,282],[223,276],[226,268],[228,267],[231,259],[236,253],[245,235],[247,234],[250,226],[252,225],[253,221],[258,215],[267,197],[269,196],[270,192],[275,186],[277,180],[284,172],[289,170],[290,168],[299,165],[321,165],[321,166],[323,165],[323,166],[330,166],[337,169],[347,179],[352,190],[356,194],[358,200],[360,201],[362,207],[364,208],[366,214],[368,215],[370,221],[374,225]],[[90,332],[73,332],[66,329],[64,326],[62,326],[59,320],[57,319],[55,313],[53,312],[52,308],[50,307],[50,305],[48,304],[48,302],[44,297],[43,294],[44,278],[48,273],[48,271],[50,270],[50,268],[52,267],[54,261],[56,260],[58,254],[62,250],[65,243],[61,238],[61,236],[59,235],[55,225],[50,219],[49,215],[47,214],[40,200],[38,199],[36,193],[32,189],[24,173],[22,172],[21,168],[19,167],[17,161],[18,148],[21,142],[23,141],[26,133],[28,132],[29,128],[33,124],[34,120],[42,113],[52,111],[52,110],[81,110],[91,114],[93,117],[97,119],[101,127],[103,128],[108,140],[110,141],[116,153],[118,154],[123,166],[127,170],[136,188],[141,194],[145,204],[150,210],[152,216],[154,217],[156,223],[158,224],[160,230],[162,231],[164,237],[166,238],[168,244],[170,245],[177,260],[182,266],[190,284],[189,295],[186,301],[184,302],[184,304],[182,305],[180,311],[178,312],[176,318],[171,323],[171,325],[169,325],[166,329],[162,331]],[[255,56],[327,56],[339,61],[347,71],[348,75],[350,76],[351,80],[356,86],[360,96],[359,109],[355,117],[351,121],[350,125],[348,126],[347,130],[345,131],[344,135],[342,136],[342,138],[339,141],[327,146],[146,146],[146,145],[139,144],[138,142],[132,139],[132,137],[130,136],[129,132],[127,131],[126,127],[124,126],[123,122],[121,121],[120,117],[118,116],[114,108],[113,96],[116,87],[121,81],[123,75],[125,74],[130,63],[132,62],[134,56],[136,55],[139,47],[144,41],[146,35],[148,34],[155,20],[168,12],[198,11],[211,16],[218,23],[221,31],[226,37],[229,45],[231,46],[236,56]]];
function geometry(vertices) {
  const shape=new THREE.Shape();
  vertices.forEach(([x,y],i)=>shape[i?'lineTo':'moveTo']((x-200)/78,(200-y)/78));
  shape.closePath();
  const mesh=new THREE.ExtrudeGeometry(shape,{depth:.34,bevelEnabled:true,bevelSegments:5,bevelSize:.092,bevelThickness:.09});
  mesh.translate(0,0,-.17);
  return mesh;
}
function environment(renderer){
  const studio=new THREE.Scene();studio.background=new THREE.Color('#393042');
  const panel=(x,y,z,w,h,color,power=5,rx=0,ry=0)=>{
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));
    mesh.material.color.multiplyScalar(power);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0);studio.add(mesh);
  };
  panel(-5,3,3,3,11,'#ffffff',6,0,.7);panel(5,1,0,2,12,'#d4beff',5,0,-1.2);
  panel(0,7,0,12,5,'#ffffff',5,-Math.PI/2);panel(-2.9,1.3,7,3.8,9,'#ffffff',6,0,-.1);
  panel(3.1,-.4,6,.75,8,'#e6d9ff',4.5,0,.15);panel(0,-4,5,9,1,'#9671eb',3);panel(0,0,-7,7,7,'#130723',.8);
  const generator=new THREE.PMREMGenerator(renderer),target=generator.fromScene(studio,.04);
  generator.dispose();studio.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});return target;
}
export function createLogo(mount){
  let renderer,env,scene,camera,sculpture,lost=false,disposed=false,lastTime=0,lastReduced=false;
  const geometries=[],materials=[];
  function render(time=lastTime,{reduced=lastReduced}={}){
    lastTime=time;lastReduced=reduced;if(!renderer||lost||disposed)return;
    const phase=reduced?0:time;
    sculpture.rotation.set(.13+Math.sin(phase*.4)*.055,-.22+phase*Math.PI/8,-.055);
    renderer.render(scene,camera);
  }
  function resize(){
    if(!renderer||disposed)return;
    const {width,height}=mount.getBoundingClientRect();
    if(!width||!height)return;
    renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();render();
  }
  function dispose(){
    if(disposed)return;disposed=true;
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());env?.dispose();renderer?.dispose();renderer?.domElement.remove();
    mount.classList.remove('has-webgl');
  }
  try{
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0,0);
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
    renderer.domElement.setAttribute('aria-hidden','true');
    scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(37,1,.1,50);camera.position.set(0,0,9.1);
    env=environment(renderer);scene.environment=env.texture;scene.add(new THREE.AmbientLight('#d2baff',.7));
    const key=new THREE.DirectionalLight('#ffffff',4),rim=new THREE.DirectionalLight('#c4a1ff',3.5);
    key.position.set(-4,6,6);rim.position.set(6,-2,-4);scene.add(key,rim);
    materials.push(
      new THREE.MeshPhysicalMaterial({color:'#1239b4',metalness:.70,roughness:.25,clearcoat:.44,envMapIntensity:.82}),
      new THREE.MeshPhysicalMaterial({color:'#deebff',metalness:.92,roughness:.2,envMapIntensity:1.25})
    );
    sculpture=new THREE.Group();
    for(const contour of contours){
      const piece=geometry(contour);geometries.push(piece);
      sculpture.add(new THREE.Mesh(piece,materials));
    }
    scene.add(sculpture);
    mount.append(renderer.domElement);resize();mount.classList.add('has-webgl');
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;mount.classList.remove('has-webgl');});
    renderer.domElement.addEventListener('webglcontextrestored',()=>{
      if(disposed)return;
      try{env?.dispose();env=environment(renderer);scene.environment=env.texture;lost=false;resize();mount.classList.add('has-webgl');}
      catch(error){lost=true;mount.classList.remove('has-webgl');console.warn('Qwen logo stays in SVG fallback:',error);}
    });
  }catch(error){dispose();console.warn('Qwen logo uses SVG fallback:',error);}
  return {render,resize,dispose};
}

const mount=document.querySelector('.hero-mark');
const logo=createLogo(mount);
if(mount.classList.contains('has-webgl')){
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0, elapsed=0, previous=0, visible=false;
  function tick(now){
    if(previous)elapsed+=(now-previous)/1000;
    previous=now;logo.render(elapsed,{reduced:motion.matches});
    frame=requestAnimationFrame(tick);
  }
  function refresh(){
    cancelAnimationFrame(frame);previous=0;
    logo.render(elapsed,{reduced:motion.matches});
    if(visible&&!document.hidden&&!motion.matches)frame=requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh();}).observe(mount);
  new ResizeObserver(logo.resize).observe(mount);
  document.addEventListener('visibilitychange',refresh);
  motion.addEventListener('change',refresh);
}
