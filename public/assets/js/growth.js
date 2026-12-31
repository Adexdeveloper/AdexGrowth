/* Native WebGL geometry + Web Animations. No CDN dependency. */
(() => {
  'use strict';
  const motion = () => document.documentElement.dataset.motion !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 720px)');
  const observe = (element, callback) => {
    if (!('IntersectionObserver' in window)) { callback(true); return null; }
    const observer = new IntersectionObserver(entries => callback(entries[0].isIntersecting), {rootMargin:'0px',threshold:0.02});
    observer.observe(element);return observer;
  };
  // Native, one-shot staggered reveals; content is visible without JS.
  if ('IntersectionObserver' in window && motion() && Element.prototype.animate) {
    const reveal = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        reveal.unobserve(entry.target);
        if (motion()) entry.target.animate([{opacity:.55,transform:'translateY(16px)'},{opacity:1,transform:'translateY(0)'}],{duration:480,delay:Number(entry.target.dataset.growthDelay||0),easing:'cubic-bezier(.2,.7,.2,1)',fill:'none'});
      });
    },{threshold:.12});
    document.querySelectorAll('.growth-package,.growth-detail-grid article,.service-row,.category-card').forEach((element,i)=>{element.dataset.growthDelay=String((i%3)*80);reveal.observe(element);});
  }
  const line=document.querySelector('.growth-progress-line');
  if(line){let queued=false;const update=()=>{queued=false;const box=line.closest('.process-section').getBoundingClientRect();const p=Math.min(1,Math.max(0,(innerHeight*.82-box.top)/(box.height*.75)));line.style.strokeDashoffset=motion()?String(1-p):'0';};const queue=()=>{if(!queued){queued=true;requestAnimationFrame(update);}};addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue,{passive:true});update();}
  // Pause original media when offscreen. Never start a video automatically.
  document.querySelectorAll('video').forEach(video=>{video.preload='metadata';observe(video,visible=>{if(!visible&&!video.paused)video.pause();});});
  // Optional, user-requested previews use the original clips, never stock footage.
  document.querySelectorAll('[data-preview-clip]').forEach(button=>{
    const card=button.closest('.video-work-card'), thumb=card?.querySelector('.video-thumb'), note=button.parentElement.querySelector('.preview-note');
    if(!thumb)return;let preview=null,timer=0;
    function stop(message=''){clearTimeout(timer);if(preview){preview.pause();preview.removeAttribute('src');preview.load();preview.remove();preview=null;}button.setAttribute('aria-pressed','false');button.textContent='Preview 6 seconds (muted)';note.textContent=message;note.hidden=!message;}
    button.addEventListener('click',async()=>{if(preview){stop();return;}preview=document.createElement('video');preview.className='growth-clip-preview';preview.muted=true;preview.playsInline=true;preview.preload='metadata';preview.setAttribute('aria-hidden','true');preview.src=button.dataset.previewClip;thumb.append(preview);button.setAttribute('aria-pressed','true');button.textContent='Stop preview';note.hidden=true;try{await preview.play();timer=setTimeout(()=>stop(),6000);}catch{stop('Preview unavailable. Open the full video instead.');}});
    observe(card,visible=>{if(!visible&&preview)stop();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&preview)stop();});
  });
  document.querySelectorAll('.growth-service-diagram').forEach(svg=>observe(svg,visible=>svg.classList.toggle('growth-offscreen',!visible)));
  const scene=document.querySelector('.growth-scene'), canvas=scene?.querySelector('canvas');
  if(!scene||!canvas)return;
  let gl=null,program=null,buffer=null,frame=0,visible=false,disposed=false,px=0,py=0,scroll=0;
  const allowed=()=>visible&&!document.hidden&&!mobile.matches&&motion()&&!disposed;
  const vertex=`attribute vec3 a_position;attribute vec3 a_color;attribute float a_size;uniform float u_angle;uniform vec2 u_pointer;uniform float u_aspect;uniform float u_zoom;varying vec3 v_color;void main(){float c=cos(u_angle),s=sin(u_angle);vec3 p=vec3(c*a_position.x+s*a_position.z,a_position.y,-s*a_position.x+c*a_position.z);float tilt=.24+u_pointer.y*.15;float ct=cos(tilt),st=sin(tilt);p=vec3(p.x,ct*p.y-st*p.z,st*p.y+ct*p.z);p.x+=u_pointer.x*.18;float z=4.8-p.z;gl_Position=vec4(p.x*u_zoom/u_aspect,p.y*u_zoom,-p.z*.1,z);gl_PointSize=a_size*4.8/z;v_color=a_color;}`;
  const fragment=`precision mediump float;varying vec3 v_color;uniform bool u_points;void main(){if(u_points&&distance(gl_PointCoord,vec2(.5))>.5)discard;gl_FragColor=vec4(v_color,1.);}`;
  const mesh=[],paths=[],points=[];
  const put=(arr,p,c,size=1)=>arr.push(...p,...c,size);
  const sphere=(a,b,r)=>[r*Math.sin(a)*Math.cos(b),r*Math.cos(a),r*Math.sin(a)*Math.sin(b)];
  const shade=(p)=>{const light=Math.max(0,(p[0]*-.4+p[1]*.8+p[2]*.5)/.86);return [.025+light*.20,.29+light*.35,.15+light*.24];};
  // Faceted emerald core: actual 3D triangles.
  for(let i=0;i<12;i++)for(let j=0;j<20;j++){
    const a=i*Math.PI/12,b=j*2*Math.PI/20,a2=(i+1)*Math.PI/12,b2=(j+1)*2*Math.PI/20;
    const p=sphere(a,b,.86),q=sphere(a2,b,.86),r=sphere(a2,b2,.86),t=sphere(a,b2,.86);
    [[p,q,r],[p,r,t]].forEach(tri=>{const center=tri[0].map((v,k)=>(v+tri[1][k]+tri[2][k])/3);const color=shade(center);tri.forEach(v=>put(mesh,v,color));});
  }
  const orbit=(a,r,tilt)=>[Math.cos(a)*r,Math.sin(a)*r*Math.cos(tilt),Math.sin(a)*r*Math.sin(tilt)];
  for(let k=0;k<3;k++){const tilt=.55+k*.85,r=1.55+k*.25;for(let j=0;j<96;j++){const a=j*Math.PI*2/96,b=(j+1)*Math.PI*2/96;put(paths,orbit(a,r,tilt),[.40,.64,.47]);put(paths,orbit(b,r,tilt),[.40,.64,.47]);}for(let j=0;j<2;j++){const a=(k*.95+j*2.8);const p=orbit(a,r,tilt);put(points,p,[.55,.78,.31],18+k*2);put(paths,[0,0,0],[.30,.58,.39]);put(paths,p,[.30,.58,.39]);}}
  for(let i=0;i<56;i++){const a=i*2.399963,b=Math.acos(1-2*(i+.5)/56);put(points,sphere(b,a,2.25),[.65,.78,.60],2.5);}
  const all=new Float32Array([...mesh,...paths,...points]);let uniforms;
  function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('WebGL shader failed');}return s;}
  function init(){if(gl)return true;try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'});if(!gl)return false;const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('WebGL link failed');gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,all,gl.STATIC_DRAW);[['a_position',3,0],['a_color',3,12],['a_size',1,24]].forEach(([name,n,offset])=>{const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,28,offset);});uniforms=Object.fromEntries(['u_angle','u_pointer','u_aspect','u_zoom','u_points'].map(n=>[n,gl.getUniformLocation(program,n)]));gl.enable(gl.DEPTH_TEST);return true;}catch{release();return false;}}
  function release(){if(gl){if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);}gl=null;buffer=null;program=null;scene.removeAttribute('data-rendered');}
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;}
  function draw(t){frame=0;if(!allowed())return;const dpr=Math.min(devicePixelRatio||1,1.5),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1f(uniforms.u_angle,t*.00025+px*.3);gl.uniform2f(uniforms.u_pointer,px,py);gl.uniform1f(uniforms.u_aspect,w/h);gl.uniform1f(uniforms.u_zoom,2.1+scroll*.22);gl.uniform1i(uniforms.u_points,0);gl.drawArrays(gl.TRIANGLES,0,mesh.length/7);gl.drawArrays(gl.LINES,mesh.length/7,paths.length/7);gl.uniform1i(uniforms.u_points,1);gl.drawArrays(gl.POINTS,(mesh.length+paths.length)/7,points.length/7);scene.dataset.rendered='true';frame=requestAnimationFrame(draw);}
  function sync(){if(!allowed()){stop();scene.removeAttribute('data-rendered');return;}if(!frame&&init())frame=requestAnimationFrame(draw);}
  const observer=observe(scene,v=>{visible=v;sync();});scene.addEventListener('pointermove',e=>{const r=scene.getBoundingClientRect();px=(e.clientX-r.left)/r.width-.5;py=(e.clientY-r.top)/r.height-.5;},{passive:true});scene.addEventListener('pointerleave',()=>{px=py=0;});addEventListener('scroll',()=>{const r=scene.getBoundingClientRect();scroll=Math.min(1,Math.max(0,(innerHeight-r.top)/(innerHeight+r.height)));},{passive:true});document.addEventListener('visibilitychange',sync);mobile.addEventListener('change',sync);matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',sync);const mo=new MutationObserver(sync);mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();gl=null;scene.removeAttribute('data-rendered');});canvas.addEventListener('webglcontextrestored',sync);addEventListener('pagehide',()=>{disposed=true;stop();observer?.disconnect();mo.disconnect();release();},{once:true});
})();
