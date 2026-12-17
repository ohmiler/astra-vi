import * as T from 'three'
import { group, box, shape, link } from './art'
import { bake } from './coachwork'
import { at, clamp } from './math'

// The two arms and the cleared areas on the glass share the same pivots,
// lengths and sweep. Coordinates in the shader are metres along the pane.
export function glassWeather(mounted: T.Group, upright: boolean) {
  const height = upright ? 0.553 : 0.748
  const pivot = group(mounted, 0, upright ? 0.918 : 0.835, upright ? -1.275 : -0.953)
  pivot.rotation.x = upright ? 0.022 : 1.053
  const span = upright ? 0.546 : 0.683
  const arms = [-0.676, 0.004].map((x, i) => {
    const arm = group(pivot, x, i ? 0.017 : 0.004, -0.009)
    link(arm, 0x0d1015, at(0, 0, 0), at(0.31, -0.004, 0.021), 0.011)
    link(arm, 0x20232c, at(0.31, -0.004, 0.021), at(0.41, -0.003, 0.011), 0.009)
    box(arm, 0x0a0c12, (0.161 + span) / 2, 0.006, 0, span - 0.161, 0.016, 0.018)
    box(arm, 0x545765, (0.161 + span) / 2, 0.011, 0, span - 0.2, 0.003, 0.019)
    bake(arm)
    return arm
  })
  const uniforms = {
    rain: { value: 0 },
    clock: { value: 0 },
    sweep: { value: 0 },
    height: { value: height },
    span: { value: span },
    cycle: { value: 0 },
  }
  const water = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 p;
 void main(){p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;uniform float rain,clock,sweep,height,span,cycle;
 float rand(vec2 c){vec3 q=fract(vec3(c.xyx)*vec3(.1031,.11369,.13787)); q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
 vec2 droplets(vec2 pos,float n,float amount){
   vec2 cell=floor(pos*n);
   float seed=rand(cell);
   float progress=fract(clock*(.267+.29*seed)+rand(cell+.53));
   vec2 d=fract(pos*n)-.5+.58*(vec2(seed,rand(cell+.91))-.5);
   d.y+=.25*progress*progress*progress;
   d.y*=.77;float r=length(d);
   float size=(.049+.128*seed)*(.25+.75*progress);
   float bead=(1.-smoothstep(size-.043,size+.018,r))*step(seed,amount);
   vec2 a=d/(r+.0001);
   return vec2(bead,bead*(.23+.72*pow(max(0.,dot(a,vec2(.52,-.854))),7.)+.41*smoothstep(.76,1.,r/size)));
 }
 void main(){
   vec2 pos=p+vec2(0.,.5*height);
   float amount=rain;
   for(int i=0;i<2;i++){
     vec2 q=pos-vec2(-.676+.68*float(i),.004+.013*float(i));
     float a=atan(q.y,q.x);
     if(length(q)<span&&length(q)>.155&&a>.02&&a<1.66){
      float hit=acos(clamp(1.-2.*(a-.02)/1.64,-1.,1.))/6.283185;
      float age=fract(cycle-hit);
      age=min(age,fract(cycle+hit));
      amount*=smoothstep(.02,.83,age)*.83;
     }
   }
   vec2 drop=droplets(pos,41.,amount*.94)+.65*droplets(pos+vec2(.58,.27),86.,amount);
   if(drop.x<.025)discard;
   gl_FragColor=vec4(vec3(.048,.065,.082)+drop.y*.97,min(.78,.36*drop.x+.44*drop.y));
   #include <colorspace_fragment>
 }`,
  })
  const plane = shape(
    pivot,
    new T.PlaneGeometry(upright ? 1.67 : 1.52, height),
    water,
    0,
    height * 0.5,
    0.003,
  )
  plane.castShadow = plane.receiveShadow = false
  plane.renderOrder = 9
  let cycle = 0
  function update(enabled: boolean, rain: number, time: number, dt: number) {
    pivot.visible = enabled
    if (!enabled) return
    if (rain > 0.025) cycle = (cycle + dt * (0.46 + rain * 0.48)) % 1
    else if (cycle > 0) {
      cycle += dt * 0.91
      if (cycle >= 1) cycle = 0
    }
    const sweep = 0.016 + 0.82 * (1 - Math.cos(cycle * 2 * Math.PI))
    arms.forEach((a) => (a.rotation.z = sweep))
    plane.visible = rain > 0.015
    uniforms.rain.value = clamp(rain, 0, 1)
    uniforms.clock.value = time
    uniforms.cycle.value = cycle
    uniforms.sweep.value = sweep
  }
  return { update, arms, plane }
}
