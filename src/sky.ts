import type { Atmosphere } from './atmosphere'
import { freeway } from './freeway'
import { isVehicle } from './driving'
import { circuitPaint } from './circuit'
import { SOUTH, streetName } from './district'
import * as T from 'three'
import { X, Z, type Layout } from './arena'
import { WEST } from './west'
import { paint } from './geometry'
import { rng, TAU } from './math'

const vs = `
varying vec3 dir;
void main(){
  dir=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fs = `
varying vec3 dir;
uniform sampler2D grain;
uniform float secs;
uniform float night;
uniform float cinema;
uniform float alert;
uniform float route;
uniform vec3 tint;
uniform vec3 haze;
uniform vec3 horizon;
uniform float fresh;
uniform float straight;
float n(vec2 uv){return texture2D(grain,uv/256.).r;}
float clouds(vec2 p){
  float f=.52*n(p);p*=2.12;
  f+=.26*n(p);p*=2.08;
  f+=.13*n(p);p*=2.2;
  return f+.068*n(p);
}
void main(){
  vec3 d=normalize(dir);
  vec3 sun=normalize(mix(vec3(.052,.335-night*.39,-1.),vec3(-1.,.206,-.16),route));
  sun=normalize(mix(sun,vec3(-.24,.254,-1.),straight));
  float h=max(0.,d.y);
  float s=distance(d,sun);
  float west=pow(max(0.,dot(d,sun)),2.);
  vec3 warm=mix(vec3(1.,.42,.11),vec3(.96,.082,.063),smoothstep(.0,.52,h));
  warm=mix(warm,vec3(.088,.033,.116),smoothstep(.4,.91,h));
  vec3 cold=mix(vec3(.91,.185,.18),vec3(.054,.061,.16),smoothstep(-.02,.44,h));
  cold=mix(cold,vec3(.011,.024,.078),smoothstep(.32,.85,h));
  vec3 col=mix(cold,warm,west);
  vec3 local=mix(haze,tint,smoothstep(0.,.47,h));
  col=mix(col,local,fresh*.84);
  col+=vec3(.56,.18,.015)*exp(-s*4.6);
  vec2 p=vec2(d.x*.65+d.z*1.72,d.y*2.84+d.z*.17)*8.;
  p.x+=secs*.035;
  float density=clouds(p+3.*clouds(.46*p));
  float m=smoothstep(.46,.75,density)*smoothstep(.02,.26,h);
  col=mix(col,mix(vec3(.19,.045,.112),vec3(.017,.015,.056),h)*(.31+west),m*.82);
  col=mix(col,mix(tint*1.08,vec3(.97,.88,.81),west),m*fresh*.75);
  col+=vec3(.47,.11,.028)*west*smoothstep(.48,.57,density)*(1.-smoothstep(.57,.7,density));
  col+=vec3(1.,.54,.064)*pow(1.-min(1.,s),10.)*.76;
  col=mix(col,vec3(1.38,1.04,.37),1.-smoothstep(.087,.091,s));
  col*=1.-.34*smoothstep(.59,.72,clouds(p*vec2(1.,4.)))*west;
  vec3 moon=normalize(mix(vec3(-.37,.55,.99),vec3(.52,.515,-1.),cinema));
  moon=normalize(mix(moon,vec3(-1.,.29,.12),route));
  moon=normalize(mix(moon,vec3(-.33,.37,-1.),straight));
  float lunar=distance(d,moon);
  vec3 blood=mix(vec3(.19,.41,1.),vec3(1.,.033,.011),alert);
  vec3 dusk=mix(vec3(.087,.065,.25),vec3(.39,.021,.041),alert);
  vec3 blue=mix(dusk,vec3(.005,.012,.057),smoothstep(.03,.52,h));
  float cloud=smoothstep(.44,.71,density);
  vec2 starplane=d.xz/(d.y+.7)*127.;
  float chance=n(floor(starplane));
  float star=step(.91,chance)*(1.-smoothstep(.0,.156,length(fract(starplane)-.5)));
  blue+=star*smoothstep(.24,.69,h)*(.36+.26*sin(secs+chance*148.));
  blue+=blood*pow(1.-min(1.,lunar),5.)*.61;
  vec3 moonface=mix(vec3(.81,1.03,1.4),vec3(1.61,.18,.044),alert);
  moonface*=mix(.8,1.,clouds(d.xy*44.));
  blue=mix(blue,moonface,1.-smoothstep(.09,.092,lunar));
  blue=mix(blue,mix(vec3(.016,.022,.054),blood*.18,exp(-lunar*4.)),cloud*.71);
  col=mix(col,blue,smoothstep(.04,.98,night));
  vec2 range=d.xz/max(length(d.xz),.00001);
  for(int i=0;i<3;i++){
    float a=float(i);
    float hill=.018-.035*a+clouds(range*14.+vec2(43.+a*100.,18.))*.29;
    vec3 cliff=mix(vec3(.136,.036,.082),vec3(.017,.023,.052),a*.48);
    hill*=1.-fresh*.45;
    cliff=mix(cliff,tint*.32,fresh*.61);
    cliff*=.6+west*.75;
    cliff=mix(cliff,mix(dusk,vec3(.003,.006,.02),.62+.14*a),night);
    col=mix(col,cliff,1.-smoothstep(hill-.002,hill,h));
  }
  if(d.y<0.)col=vec3(.018,.021,.04);
  // Meet the fog colour at the far plane, including the gap beyond a long straight.
  col=mix(col,horizon,(1.-smoothstep(-.013,.092,d.y))*fresh);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`
export function sky(scene: T.Scene, cinema = false) {
  const a = new Uint8Array(256 * 256),
    rand = rng(419)
  for (let i = 0; i < a.length; i++) a[i] = rand() * 255
  const grain = new T.DataTexture(a, 256, 256, T.RedFormat)
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.magFilter = grain.minFilter = T.LinearFilter
  grain.needsUpdate = true
  const mat = new T.ShaderMaterial({
    vertexShader: vs,
    fragmentShader: fs,
    uniforms: {
      cinema: { value: cinema ? 1 : 0 },
      grain: { value: grain },
      secs: { value: 0 },
      night: { value: 0 },
      route: { value: 0 },
      straight: { value: 0 },
      fresh: { value: 0 },
      tint: { value: new T.Color() },
      haze: { value: new T.Color() },
      horizon: { value: new T.Color() },
      alert: { value: 0 },
    },
    depthWrite: false,
    side: T.BackSide,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(141, 40, 24), mat)
  mesh.renderOrder = -100
  mesh.frustumCulled = false
  scene.add(mesh)
  return (camera: T.Camera, t: number, night = 0, red = 0, air?: Atmosphere) => {
    mesh.position.copy(camera.position)
    mat.uniforms.secs.value = t
    mat.uniforms.night.value = night
    mat.uniforms.route.value = Math.max(0, Math.min(1, (WEST.edge - camera.position.x) / 60))
    mat.uniforms.alert.value = red
    mat.uniforms.fresh.value = air?.strength ?? 0
    mat.uniforms.straight.value = air?.straight ? 1 : 0
    if (air) {
      mat.uniforms.tint.value.copy(air.tint)
      mat.uniforms.haze.value.copy(air.horizon)
      if (scene.fog) mat.uniforms.horizon.value.copy(scene.fog.color)
    }
  }
}

// A single seeded road atlas stores weathered markings, contact shadows and cracks.
function parkingLot({ props, multi }: Layout, quality: number) {
  const r = rng(41994),
    unit = quality === 2 ? 256 : quality === 0 ? 96 : Math.max(innerWidth, innerHeight) < 900 ? 128 : 160,
    w = 14 * unit,
    h = 11 * unit
  const draw = (c: CanvasRenderingContext2D) => {
    c.fillStyle = '#363946'
    c.fillRect(0, 0, w, h)
    c.save()
    c.scale(w / (X - WEST.edge), h / (SOUTH + Z))
    c.translate(-WEST.edge, Z)
    c.lineWidth = 0.09
    function line(x1: number, z1: number, x2: number, z2: number, col: string, thick = 0.09) {
      c.beginPath()
      c.moveTo(x1, z1)
      c.lineTo(x2, z2)
      c.strokeStyle = col
      c.lineWidth = thick
      c.stroke()
    }
    for (let i = 0; i < 16; i++) {
      const x = -22 + i * 3.1
      line(x, -16.9, x, -10, '#c4b292')
      line(x, 11.9, x, 17.4, '#b2a18a')
    }
    for (const z of [-17, 17.4]) {
      line(-23, z, 23, z, '#c9a558', 0.14)
      line(-23, z - 0.19, 23, z - 0.19, '#a88256', 0.064)
    }
    for (let z = -16; z < 17; z += 3.35) {
      line(-22.3, z, -17.45, z, '#a49d89')
      line(22.4, z, 17.82, z, '#a49d89')
    }
    for (let x = -19; x < 21; x += 4.4) for (const z of [-0.32, 0]) line(x, z, x + 2.68, z, '#cca635', 0.106)
    for (const x of [-11, 2, 14]) {
      c.save()
      c.translate(x, -2.1)
      c.rotate(Math.PI)
      c.fillStyle = '#b2a87f'
      c.beginPath()
      c.moveTo(-1.12, -0.142)
      for (const [x1, z] of [
        [0.32, -0.142],
        [0.32, -0.48],
        [1.16, 0],
        [0.32, 0.48],
        [0.32, 0.142],
        [-1.12, 0.142],
      ])
        c.lineTo(x1, z)
      c.fill()
      c.restore()
    }
    c.fillStyle = '#878173'
    c.fillRect(-X, -Z, 2 * X, 1.45)
    c.fillRect(-X, -Z, 1.32, 2 * Z)
    c.fillRect(X - 1.42, -Z, 1.42, 2 * Z)
    for (let x = -23; x < 23; x += 2.4) line(x, -19, x, -17.55, '#292e3a', 0.021)
    for (const x of [-21.6, 21.55])
      for (let z = -19; z < 19; z += 2.2) line(x - 1.56, z, x + 1.56, z, '#292e3a', 0.021)
    // Loading bays and a striped path toward the west entrance.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = WEST.lot + 1.5 + i * 3.1
        line(x, side * 12, x, side * 17.6, '#d2bb85')
      }
      line(WEST.lot, side * 17.6, -23, side * 17.6, '#d2bb85')
      line(-38, side * 9.3, -25, side * 9.3, '#d3973e', 0.14)
    }
    for (let i = 0; i < 5; i++) {
      const x = -24.8 + i * 0.85
      for (const side of [-1, 1]) line(x, 0, x + 0.69, side * 1.56, '#a7ead4', 0.27)
    }
    for (const z of [20, 26.5, 43, 45.9]) line(WEST.lot, z, X, z, '#b38451', 0.09)
    for (let x = WEST.lot; x < X - 1; x += 3.4) line(x, 23.15, x + 1.6, 23.15, '#e8bd67', 0.15)
    for (const x of [-33, -17, -7.2, 8, 16]) {
      for (let j = 0; j < 6; j++) line(x - 1.2, 20.5 + j * 1.02, x + 1.2, 20.5 + j * 1.02, '#a4a998', 0.38)
      for (let i = 0; i < 3; i++)
        for (const k of [-1, 1]) line(x + 1.12 * k, 17.7 + i * 0.69, x, 18.19 + i * 0.69, '#8de4ff', 0.24)
    }
    c.save()
    c.translate(-17, 27.83)
    c.rotate(Math.PI)
    c.textAlign = 'center'
    c.font = '900 1.24px "Barlow Condensed",sans-serif'
    c.fillStyle = '#eed298'
    c.fillText(streetName(!multi).toUpperCase(), 0, 0, 9)
    c.restore()
    circuitPaint(c)
    for (let i = 0; i < 315; i++) {
      let x = WEST.edge + r() * (X - WEST.edge),
        z = r() * (SOUTH + Z) - Z,
        a = r() * TAU
      for (let k = 0; k < 18; k++) {
        a += r() * 1.75 - 0.82
        const x1 = x + Math.sin(a) * r() * 0.54,
          z1 = z + Math.cos(a) * r() * 0.6
        line(x, z, x1, z1, 'rgba(6,13,23,.63)', r() * 0.04 + 0.013)
        x = x1
        z = z1
      }
    }
    for (let i = 0; i < 19; i++) {
      const x = r() * 40 - 20,
        z = r() * 31 - 16
      c.save()
      c.translate(x, z)
      c.rotate(r() * Math.PI)
      c.scale(0.55 + r() * 2, 0.34 + r())
      for (let j = 0; j < 65; j++) {
        const a = r() * TAU,
          t = r() ** 2
        c.fillStyle = r() < 0.26 ? '#461620a1' : '#180e19ae'
        c.beginPath()
        c.arc(Math.cos(a) * t, Math.sin(a) * t, (r() * 0.089 + 0.018) * (1.4 - t), 0, TAU)
        c.fill()
      }
      c.restore()
    }
    for (let i = 0; i < 9; i++) {
      const x = r() * 28 - 14,
        z = r() * 23 - 11,
        a = r() * TAU
      for (let j = 0; j < 2; j++) {
        c.lineWidth = 0.2
        c.strokeStyle = 'rgba(12,12,23,.34)'
        c.beginPath()
        c.arc(x, z, 6 + j * 1.42, a, a + 1.85)
        c.stroke()
      }
    }
    for (const b of props) {
      if (isVehicle(b)) continue
      c.fillStyle = 'rgba(0,4,12,.62)'
      c.shadowColor = '#020411'
      c.shadowBlur = 28 * (unit / 256)
      c.fillRect(b.x1 - 0.08, b.z1 - 0.11, b.w + 0.16, b.d + 0.22)
    }
    c.restore()
    const data = c.getImageData(0, 0, w, h)
    const a = data.data
    for (let i = 0; i < a.length; i += 4) {
      const k = r(),
        t = k < 0.045 ? 0.35 : k > 0.965 ? 1.55 : 0.64 + k * 0.67
      if (a[i] > 90 && r() < 0.3) {
        a[i] = 54
        a[i + 1] = 57
        a[i + 2] = 70
      }
      a[i] *= t
      a[i + 1] *= t
      a[i + 2] *= t
    }
    return new Uint8Array(a.buffer)
  }
  // Upload the pixels we already read for the asphalt grain. Keeping a
  // second full-size painted canvas here costs up to 38 MiB per town.
  const work = document.createElement('canvas')
  work.width = w
  work.height = h
  const pixels = draw(work.getContext('2d', { willReadFrequently: true })!)
  work.width = work.height = 1
  const map = new T.DataTexture(pixels, w, h)
  // Flip in the UV matrix. A CPU flip asks WebGL for a second full
  // upload buffer when changing detail or swapping between towns.
  map.repeat.y = -1
  map.offset.y = 1
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = T.LinearMipMapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  map.anisotropy = 8
  return map
}

let roadGrain: T.CanvasTexture
function wetMap() {
  const r = rng(654)
  const tex = paint(512, 512, (c) => {
    const im = c.createImageData(512, 512)
    for (let i = 0; i < im.data.length; i += 4) {
      im.data[i] = r() * 255
      im.data[i + 1] = r() * 255
      im.data[i + 2] = r() * 255
      im.data[i + 3] = 255
    }
    c.putImageData(im, 0, 0)
  })
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.colorSpace = T.NoColorSpace
  tex.anisotropy = 1
  return tex
}
export class Ground {
  private surface: T.Mesh<T.PlaneGeometry, T.MeshStandardMaterial>
  readonly road: ReturnType<typeof freeway>
  private mirror = new T.PerspectiveCamera()
  private reflection = new T.WebGLRenderTarget(640, 360)
  private project = new T.Matrix4()
  private enabled = { value: 1 }
  constructor(
    scene: T.Scene,
    private arena: Layout,
    quality: number,
  ) {
    const material = new T.MeshStandardMaterial({
      map: parkingLot(arena, quality),
      roughness: 0.78,
      metalness: 0.11,
    })
    const noise = (roadGrain ??= wetMap())
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        reflectMap: { value: this.reflection.texture },
        reflectMatrix: { value: this.project },
        grain: { value: noise },
        reflectPower: this.enabled,
      })
      shader.vertexShader =
        'uniform mat4 reflectMatrix; varying vec4 mirrorCoord; varying vec3 world;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
        world=(modelMatrix*vec4(position,1.)).xyz;
        mirrorCoord=reflectMatrix*vec4(world,1.);`,
        )
      shader.fragmentShader =
        'varying vec4 mirrorCoord; varying vec3 world; uniform sampler2D reflectMap; uniform sampler2D grain; uniform float reflectPower;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec2 p=world.xz;
        // Basement stair openings. The corresponding walkable slabs are in heights.ts.
        float u=mod(p.x+41.,16.)-8.;
        if(world.x>-41. && abs(world.z-59.)<7. && abs(u)<6.5) discard;
        vec2 uv=mirrorCoord.xy/mirrorCoord.w*.5+.5;
        vec3 bits=texture2D(grain,p*.15).rgb;
        float puddles=texture2D(grain,p*.00093).g*.52+texture2D(grain,p*.0034).g*.29+texture2D(grain,p*.0125).r*.19;
        float wet=smoothstep(.43,.59,puddles+.14*(bits.b-.5));
        float lane=1.-smoothstep(5.,16.,abs(world.x-.35));
        vec2 bend=texture2D(grain,p*vec2(.033,.087)).rg-.5;
        bend+=bits.xy-.5;
        bend*=vec2(.025,.19)*mix(.91,.26,wet);
        vec3 ref=texture2D(reflectMap,clamp(uv+bend,.002,.998)).rgb;
        float gloss=mix(.09,.44,wet)*(.48+.82*bits.r);
        gloss*=1.-smoothstep(.15,.84,normalize(vViewPosition).y);
        float curb=smoothstep(0.,.15,min(21.6-world.x,world.z+17.55));
        outgoingLight*=1.18-wet*.34;
        outgoingLight+=ref*gloss*reflectPower*curb;
        outgoingLight+=vec3(.12,.033,.003)*lane*wet*bits.b*.28;
        #include <opaque_fragment>`,
        )
    }
    this.surface = new T.Mesh(new T.PlaneGeometry(X - WEST.edge, SOUTH + Z), material)
    this.surface.position.z = (SOUTH - Z) / 2
    this.surface.position.x = (X + WEST.edge) / 2
    this.surface.rotation.x = -Math.PI * 0.5
    this.surface.receiveShadow = true
    scene.add(this.surface)
    this.road = freeway(scene, material, !arena.multi)
  }
  disposeTargets() {
    this.reflection.dispose()
    this.surface.material.map?.dispose()
  }
  get loaded() {
    return this.surface.material.map !== null
  }
  unload() {
    if (!this.loaded) return
    this.disposeTargets()
    this.surface.material.map = null
  }
  setDetail(quality: number) {
    if (!quality) this.reflection.setSize(1, 1)
    const material = this.surface.material
    material.map?.dispose()
    material.map = null
    material.map = parkingLot(this.arena, quality)
  }
  reflect(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, quality: number) {
    this.enabled.value = quality === 0 ? 0 : 1
    if (!quality) return
    const mirror = this.mirror
    mirror.aspect = camera.aspect
    mirror.fov = camera.fov
    mirror.near = camera.near
    mirror.far = camera.far
    mirror.position.copy(camera.position)
    mirror.position.y *= -1
    mirror.rotation.set(-camera.rotation.x, camera.rotation.y, -camera.rotation.z, 'YXZ')
    mirror.updateProjectionMatrix()
    mirror.updateMatrixWorld()
    this.project.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const edge = quality === 2 ? 860 : Math.min(innerWidth, innerHeight) < 600 ? 352 : 512
    this.reflection.setSize(
      Math.max(1, Math.round(edge * Math.min(1, camera.aspect))),
      Math.max(1, Math.round(edge / Math.max(1, camera.aspect))),
    )
    this.road.hide(true)
    this.surface.visible = false
    renderer.setRenderTarget(this.reflection)
    renderer.clear()
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    this.surface.visible = true
    this.road.hide(false)
  }
}
