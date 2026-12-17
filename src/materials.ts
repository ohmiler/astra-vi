import { roadSurface } from './procedural'
import * as T from 'three'
export const uniforms = {
  sunset: { value: 0 },
  rain: { value: 0 },
  wet: { value: 0.94 },
  clockT: { value: 0 },
  reflection: { value: null as T.Texture | null },
  mirrorVP: { value: new T.Matrix4() },
  skyColor: { value: new T.Color() },
  horizon: { value: new T.Color() },
  sunDir: { value: new T.Vector3() },
  day: { value: 1 },
  mirrorOn: { value: 0 },
}
export const noise = `
float hash(vec2 p){
 vec3 f=fract(vec3(p.xyx)*.1031);f+=dot(f,f.yzx+33.33);return fract((f.x+f.y)*f.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){return .55*noise2(p)+.26*noise2(p*2.18)+.13*noise2(p*4.37)+.06*noise2(p*9.21);}`
export const header =
  `
uniform float wet,rain,clockT,day,mirrorOn;
uniform vec3 skyColor,horizon,sunDir;
uniform mat4 mirrorVP;uniform sampler2D reflection;
varying vec3 worldV;
` +
  noise +
  '\n'
export function wind(material: T.MeshStandardMaterial) {
  material.onBeforeCompile = (s) => {
    s.uniforms.clockT = uniforms.clockT
    s.vertexShader =
      'uniform float clockT;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 float gust=sin(clockT*1.7+instanceMatrix[3].x+position.z*.73)+.32*cos(clockT*3.1+position.x);
 transformed.y+=gust*.042*length(position.xz);
 transformed.x+=gust*.115;`,
      )
  }
}
export function paving(material: T.MeshStandardMaterial, walk: boolean) {
  const maps = roadSurface(walk)
  material.customProgramCacheKey = () => (walk ? 'terrazzo' : 'asphalt')
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader =
      'varying vec3 worldV;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nworldV=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;',
      )
    Object.assign(s.uniforms, maps)
    s.fragmentShader =
      header +
      'uniform sampler2D surfaceAlbedo,surfaceNormal;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec2 wp=worldV.xz;
        vec2 baseUV=wp/${walk ? '5.14' : '3.57'};
        vec2 bump=vec2(0.);
        float broad=noise2(wp*.31),grain=noise2(wp*2.4);
        float blotch=fbm(wp*vec2(.78,.91))*.78+.14*broad+.08*grain;
        float basin=1.-smoothstep(.08,.98,length((wp-vec2(-9.45,-2.4))*vec2(.73,.53)));
        float water=smoothstep(.555,.675,blotch+.089*wet-.078+.38*basin)*wet;
        float roadWear=1.;
        {
          vec3 texel=texture2D(surfaceAlbedo,baseUV).rgb;
          bump=texture2D(surfaceNormal,baseUV).rg*2.-1.;
          ${
            walk
              ? 'diffuseColor.rgb=mix(diffuseColor.rgb,texel*vec3(1.34,1.45,1.54),.91);'
              : `float tracks=abs(abs(mod(wp.x+1.98,3.96)-1.98)-1.06);
            roadWear=1.-.24*(1.-smoothstep(.04,.38,tracks))*(1.-smoothstep(7.,8.,abs(wp.x)));
            diffuseColor.rgb=mix(diffuseColor.rgb,texel*vec3(.75,.80,.978),.92)*roadWear;`
          }
        }
        diffuseColor.rgb*= (.814+.26*broad+.14*grain)*(1.-wet*.226-water*.29);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
        roughnessFactor=clamp(.865-.4*wet-.35*water+.11*(grain-.5)-.2*(1.-roadWear),.09,.95);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
        normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y)*(.46-.419*water));
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        if(mirrorOn>.5&&worldV.y<.08&&wet>.01){
          vec4 uv=mirrorVP*vec4(worldV,1.);
          vec2 st=uv.xy/uv.w*.5+.5;
          float ripple=sin(clockT*18.+wp.x*36.+wp.y*21.)*rain;
          vec2 distortion=(vec2(.002,.026)*(blotch-.5)+bump*.013)*(.96-.71*water)+vec2(.0004,.0015)*ripple;
          vec3 tint=texture2D(reflection,clamp(st+distortion,.002,.998)).rgb;
          float grazing=1.-abs(normalize(cameraPosition-worldV).y);
          outgoingLight=mix(outgoingLight,tint,(.032*wet+.344*water)*(.23+.77*grazing));
        }else outgoingLight+=horizon*water*.039;
        #include <opaque_fragment>`,
        )
  }
}
