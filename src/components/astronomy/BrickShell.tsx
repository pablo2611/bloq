import React, { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as Three from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Piece } from '../../../blocks'
import { FrameClock } from './RenderRuntime'

const stud = new Three.CylinderGeometry(0.5, 0.5, 1, 10, 1, true).translate(0, 2, 0)
const lid = new Three.CircleGeometry(0.5, 10, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 2.5, 0)
const template = mergeGeometries([new Three.BoxGeometry(), stud, lid])
const simple = mergeGeometries([
  new Three.BoxGeometry(),
  new Three.CylinderGeometry(0.5, 0.5, 1, 6, 1, true).translate(0, 2, 0),
  new Three.CircleGeometry(0.5, 6, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 2.5, 0),
])
const distant = new Three.BoxGeometry()
export const brickVertex = `
attribute vec3 studScale;
vec3 brickPosition(){
  if(position.y < 1.) return position;
  return vec3(position.x,position.y-1.56666667,position.z)*studScale+vec3(0.,.5,0.);
}`
export const daylight = new Three.Vector3()
const standard = new Three.ShaderMaterial({
  uniforms: { sun: { value: daylight } },
  vertexShader:
    brickVertex +
    `
uniform vec3 sun;
varying vec3 shade;
varying vec2 contact;
void main(){
 vec4 local=instanceMatrix*vec4(brickPosition(),1.);
 vec4 view=modelViewMatrix*local;
 vec3 eye=normalize(-view.xyz);
 vec3 axis=normalize(normalMatrix*instanceMatrix[3].xyz);
 vec3 face=normalize(normalMatrix*mat3(instanceMatrix)*normal);
 vec3 light=mat3(viewMatrix)*sun;
 float altitude=dot(axis,light);
 float day=smoothstep(-.12,.16,altitude);
 float diffuse=day*(.25*max(0.,altitude)+.86*max(0.,dot(face,light)));
 float edge=1.-max(0.,dot(axis,eye));
 float shine=max(0.,dot(reflect(-light,face),eye));
 shine*=shine;shine*=shine;shine*=shine;shine*=shine;
 bool sea=instanceColor.b>instanceColor.g*1.7;
 bool land=instanceColor.g>instanceColor.b*1.6;
 vec3 reflection=vec3(.54,.83,1.)*shine*day*(sea?.49:.135);
 vec3 rim=(sea||land?vec3(.08,.45,1.):vec3(.21,.24,.31))*edge*edge*(.08+.67*day);
 shade=instanceColor*(vec3(.039,.061,.115)+diffuse*vec3(1.14,1.07,.98))+reflection+rim;
 if(position.y>1. && normal.y<.5)shade*=.72;
 contact=position.y<1.&&normal.y>.9&&studScale.x>0.?position.xz+.055*vec2(dot(light,normalize(normalMatrix*instanceMatrix[0].xyz)),dot(light,normalize(normalMatrix*instanceMatrix[2].xyz))):vec2(1.);
 gl_Position=projectionMatrix*view;
}`,
  fragmentShader: `varying vec3 shade;varying vec2 contact;
void main(){float ao=.56+.44*smoothstep(.048,.17,dot(contact,contact));gl_FragColor=vec4(shade*ao,1.);
#include <colorspace_fragment>
}`,
})

function pack(pieces: Piece[]) {
  const geometry = (pieces.length < 240 ? distant : pieces.length < 1050 ? simple : template).clone()
  const caps = new Three.InstancedBufferAttribute(new Float32Array(pieces.length * 3), 3)
  geometry.setAttribute('studScale', caps)
  const matrices = new Float32Array(pieces.length * 16),
    normals = new Float32Array(pieces.length * 3)
  const colors = new Float32Array(pieces.length * 3),
    studs = new Float32Array(pieces.length * 3)
  const transform = new Three.Object3D(),
    tint = new Three.Color(),
    normal = new Three.Vector3()
  let outer = 0,
    angle = 0
  pieces.forEach((piece, index) => {
    const [width, depth, length] = piece.size
    const diameter = piece.stud ? Math.min(width, length) : 0
    transform.position.set(...piece.at)
    transform.scale.set(...piece.size)
    transform.quaternion.identity()
    if (piece.rotation) transform.quaternion.copy(piece.rotation)
    transform.updateMatrix()
    transform.matrix.toArray(matrices, index * 16)
    normal
      .copy(transform.position)
      .normalize()
      .toArray(normals, index * 3)
    tint.set(piece.color).toArray(colors, index * 3)
    studs.set([(diameter * 0.54) / width, (diameter * 0.15) / depth, (diameter * 0.54) / length], 3 * index)
    const center = transform.position.length(),
      halfWidth = Math.hypot(width, length) * 0.5
    outer = Math.max(outer, Math.hypot(center + depth * 0.5 + diameter * 0.14, halfWidth))
    angle = Math.max(angle, Math.atan2(halfWidth, center - depth * 0.5))
  })
  return { geometry, caps, matrices, normals, colors, studs, angle, outer }
}

export function Level({ children }: { children: React.ReactNode }) {
  const group = useRef<Three.Group>(null!)
  const eye = useMemo(() => new Three.Vector3(), [])
  const clock = React.useContext(FrameClock)
  const index = useRef(-1)
  useFrame(({ camera, size, gl }) => {
    const node = group.current
    if (!node.parent?.visible) return
    node.worldToLocal(eye.copy(camera.position))
    const diameter =
      (size.height * gl.getPixelRatio() * camera.projectionMatrix.elements[5]) / Math.max(0.01, eye.length())
    const thresholds = [85, 245, 420, 610]
    let next = 0
    while (
      next <= clock.level &&
      next < node.children.length - 1 &&
      diameter > thresholds[next] * (index.current > next ? 0.88 : 1)
    )
      next++
    if (next === index.current) return
    index.current = next
    node.children.forEach((child, slot) => (child.visible = slot === next))
  }, -0.25)
  return <group ref={group}>{children}</group>
}

const gold = new Three.Color('#f8bc41').toArray()
export const BrickShell = React.memo(function BrickShell({
  pieces,
  core,
  material = standard,
  selected = -1,
}: {
  pieces: (Piece & { regions?: number })[]
  core: number
  material?: Three.Material
  selected?: number
}) {
  const mesh = useRef<Three.InstancedMesh>(null!)
  const packed = useMemo(() => pack(pieces), [pieces])
  const eye = useMemo(() => new Three.Vector3(), [])
  const last = useMemo(() => new Three.Vector3(Infinity, 0, 0), [packed, selected])
  useLayoutEffect(() => {
    const batch = mesh.current
    batch.instanceColor = new Three.InstancedBufferAttribute(new Float32Array(pieces.length * 3), 3)
    for (const buffer of [packed.caps, batch.instanceMatrix, batch.instanceColor])
      buffer.setUsage(Three.DynamicDrawUsage)
    return () => packed.geometry.dispose()
  }, [packed])
  useFrame(({ camera }) => {
    const batch = mesh.current
    for (let ancestor: Three.Object3D | null = batch; ancestor; ancestor = ancestor.parent)
      if (!ancestor.visible) return
    batch.worldToLocal(eye.copy(camera.position))
    if (last.distanceToSquared(eye) < 0.0004) return
    last.copy(eye)
    const { normals, outer, angle, matrices, colors, studs, caps } = packed
    const distance = eye.length()
    eye.normalize()
    const horizon = Math.acos(Math.min(1, core / distance)) + Math.acos(core / outer) + angle + 0.015
    const threshold = distance <= outer ? -1 : Math.cos(Math.min(Math.PI, horizon))
    const instances = batch.instanceMatrix,
      rgb = batch.instanceColor!
    let count = 0
    for (let index = 0; index < pieces.length; index++) {
      const base = index * 3
      if (normals[base] * eye.x + normals[base + 1] * eye.y + normals[base + 2] * eye.z < threshold) continue
      const highlighted = selected >= 0 && ((pieces[index].regions ?? 0) & (1 << selected)) !== 0
      for (let slot = 0; slot < 16; slot++) instances.array[16 * count + slot] = matrices[16 * index + slot]
      for (let channel = 0; channel < 3; channel++) {
        rgb.array[count * 3 + channel] = highlighted ? gold[channel] : colors[base + channel]
        caps.array[count * 3 + channel] = studs[base + channel]
      }
      count++
    }
    batch.count = count
    for (const attribute of [instances, rgb, caps]) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, count * attribute.itemSize)
      attribute.needsUpdate = true
    }
  })
  return <instancedMesh ref={mesh} args={[packed.geometry, material, pieces.length]} frustumCulled={false} />
})
