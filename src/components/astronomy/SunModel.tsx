import React, { useEffect, useMemo } from 'react'
import { AdditiveBlending, ShaderMaterial, RingGeometry } from 'three'
import { useFrame } from '@react-three/fiber'
import { shell } from '../../../blocks'
import { BrickShell, brickVertex } from './BrickShell'
import { FrameClock } from './RenderRuntime'

const surface = `
uniform vec2 phase;
varying vec3 tint;
varying float relief;
void main(){
  vec4 vertex = instanceMatrix * vec4(brickPosition(),1.);
  vec3 center = normalize(instanceMatrix[3].xyz);
  vec3 eye = normalize(-(modelViewMatrix*vertex).xyz);
  vec3 outward = normalize(normalMatrix*center);
  vec3 facet = normalize(normalMatrix*mat3(instanceMatrix)*normal);
  float plasma = sin(center.x*13.+phase.x+sin(center.z*9.))*cos(center.y*17.+phase.y+center.z*6.);
  float incidence = max(0.,dot(eye,outward));
  float bevel = max(0.,dot(facet, normalize(vec3(-.4,.7,.55))));
  tint = mix(instanceColor,vec3(1.,.91,.39),.32+.32*plasma);
  tint.g *= .39+.77*incidence;
  relief = .44+.41*max(dot(outward,facet),0.)+.32*bevel+.16*plasma;
  if(position.y>1. && normal.y<.5)relief*=.65;
  gl_Position = projectionMatrix*modelViewMatrix*vertex;
}`
const corona = `
varying vec3 polar;
uniform float quality;
void main(){
  float radius=polar.x;
  float edge=max(0.,radius-1.);
  float streak=cos(polar.z+edge*11.)*.30+.70;
  vec3 falloff=exp2(-edge*vec3(13.-polar.y*7.,5.,53.));
  vec3 glow=vec3(1.,.35,.055)*falloff.x*streak+vec3(1.,.12,.035)*falloff.y*.66;
  glow+=vec3(1.,.81,.37)*falloff.z;
  float loop=abs(edge-.165*polar.y);
  glow+=vec3(1.,.29,.042)*(1.-smoothstep(.0,.022,loop))*falloff.y*.9;
  if(quality>0.5){
    float filament=sin(polar.z*2.+edge*24.+polar.y*3.);
    glow+=vec3(.67,.19,.025)*falloff.x*filament*filament*.44;
    if(quality>1.5)glow+=vec3(.6,.22,.09)*falloff.y*pow(max(0.,cos(polar.z*3.-edge*16.)),6.)*.32;
  }
  gl_FragColor=vec4(glow*(1.-smoothstep(1.8,2.2,radius)),1.);
}`
function annulus(segments: number) {
  const geometry = new RingGeometry(0.93, 2.2, segments)
  const uv = geometry.getAttribute('uv')
  for (let index = 0; index < uv.count; index++)
    uv.setXY(index, index <= segments ? 0.93 : 2.2, (2 * Math.PI * (index % (segments + 1))) / segments)
  return geometry
}
const rings = [annulus(192), annulus(384)]
export function SunModel({ bands }: { bands: number }) {
  const glow = React.useRef<ShaderMaterial>(null!)
  const clock = React.useContext(FrameClock)
  const pieces = useMemo(() => shell('Sun', bands), [bands])
  const uniforms = useMemo(() => ({ phase: { value: [0, 0] }, quality: { value: 0 } }), [])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms,
        vertexShader: brickVertex + surface,
        fragmentShader: `
    varying vec3 tint; varying float relief;
    void main(){gl_FragColor=vec4(tint*relief,1.);
    #include <colorspace_fragment>
    }`,
      }),
    [uniforms],
  )
  useEffect(() => () => material.dispose(), [material])
  useFrame(() => {
    const ms = clock.surface
    glow.current.uniforms.quality.value = clock.level
    const period = 6400
    uniforms.phase.value[0] = ((ms % period) * Math.PI * 2) / period
    uniforms.phase.value[1] = ((ms % (period * 4)) * Math.PI * 0.5) / period
  })
  return (
    <>
      <mesh>
        <sphereGeometry args={[1 - 1.25 / bands, 48, 32]} />
        <meshBasicMaterial color="#ff6012" />
      </mesh>
      <BrickShell material={material} pieces={pieces} core={1 - 1.25 / bands - 0.005} />
      <mesh renderOrder={2} geometry={rings[bands > 16 ? 1 : 0]}>
        <shaderMaterial
          ref={glow}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          vertexShader={`varying vec3 polar;uniform vec2 phase;
        void main(){
          vec4 center=modelViewMatrix[3];
          float radius=length(modelViewMatrix[0].xyz);
          float ratio=radius/max(radius*1.01,length(center.xyz));
          float plume=sin(17.*uv.y+phase.x+sin(6.*uv.y+phase.y)*2.)*.68+.32*sin(39.*uv.y-2.*phase.x);
          polar=vec3(uv.x,plume,83.*uv.y+plume*5.+phase.y*4.);
          center.xy+=position.xy*radius*inversesqrt(1.-ratio*ratio);
          gl_Position=projectionMatrix*center;
        }`}
          fragmentShader={corona}
        />
      </mesh>
    </>
  )
}
