import React, { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { FrameClock } from './RenderRuntime'
import { BackSide, Vector3, DataTexture, LinearFilter, RedFormat, ShaderMaterial } from 'three'
const noiseMap = new DataTexture(
  Uint8Array.from({ length: 256 * 256 }, (_, index) => {
    const hash =
      Math.sin(((index % 256) - 128) * 127.1 + (Math.floor(index / 256) - 128) * 311.7) * 43758.5453
    return Math.round((hash - Math.floor(hash)) * 255)
  }),
  256,
  256,
  RedFormat,
)
noiseMap.magFilter = noiseMap.minFilter = LinearFilter
noiseMap.needsUpdate = true
const fragment = `varying vec3 ray;
 uniform vec3 sun;uniform float cover;uniform float quality;
 uniform sampler2D noiseMap;
 float noise(vec2 p){vec2 f=fract(p);return texture2D(noiseMap,(floor(p)+f*f*(3.-2.*f)+128.5)/256.).r;}
 void main(){vec3 dir=normalize(ray);float height=clamp(dir.y,0.,1.);
 float daylight=smoothstep(-.22,.18,sun.y);float dusk=exp(-abs(sun.y+.02)*10.);
 float mu=clamp(dot(dir,sun),-1.,1.);float rayleigh=.75*(1.+mu*mu);float g=.78;float inv=inversesqrt(1.+g*g-2.*g*mu);float mie=(1.-g*g)*inv*inv*inv;
 vec3 night=mix(vec3(.024,.049,.14),vec3(.004,.009,.043),height);
 vec3 sky=mix(night,mix(vec3(.4,.72,1.),vec3(.038,.20,.68)*rayleigh,sqrt(height)),daylight);
 sky+=vec3(.94,.24,.06)*dusk*pow(1.-height,2.)*(.55+.45*mu)+vec3(.95,.68,.36)*.03*mie*daylight;
 if(cover>0.){vec2 uv=dir.xz*4./(.32+height);float cloud=noise(uv);if(quality>.5)cloud=.65*cloud+.25*noise(uv*3.)+.1*noise(uv*9.);if(quality>1.5)cloud+=.08*(noise(uv*18.)-.5);sky=mix(sky,vec3(.82,.86,.94)*(.07+daylight),smoothstep(.94-cover*.83,1.15-cover*.83,cloud)*.8);}
 sky=mix(vec3(.002,.005,.018),sky,smoothstep(-.18,.0,dir.y));
 gl_FragColor=vec4(sky,1.);
 #include <colorspace_fragment>
 }`
export function AtmosphericSky({ sun, cover }: { sun: Vector3; cover: number }) {
  const uniforms = useMemo(
    () => ({
      sun: { value: sun },
      cover: { value: cover },
      noiseMap: { value: noiseMap },
      quality: { value: 1 },
    }),
    [sun, cover],
  )
  const clock = React.useContext(FrameClock)
  const material = React.useRef<ShaderMaterial>(null!)
  useFrame(() => {
    material.current.uniforms.quality.value = clock.level
  })
  return (
    <mesh renderOrder={-10}>
      <sphereGeometry args={[100, 40, 24]} />
      <shaderMaterial
        ref={material}
        depthWrite={false}
        side={BackSide}
        uniforms={uniforms}
        vertexShader="varying vec3 ray;void main(){ray=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
        fragmentShader={fragment}
      />
    </mesh>
  )
}
