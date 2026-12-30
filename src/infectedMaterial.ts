import * as T from 'three'
import atlas from '../art/infected.png'
import { rng } from './math'

export const edgeLight = new T.Color(0xff8233)
export const fillLight = new T.Color(0xaafffc)
export const bloodEffects = { value: 1 }
let faces: T.Texture, grain: T.DataTexture
const loaded = { value: 0 }

// Band-limited noise, fine fibres and broken-up stains. Use bind-pose
// coordinates so weathering stays on the cloth through every animation.
function weave() {
  const size = 256,
    random = rng(9237),
    data = new Uint8Array(size * size * 4)
  const fields = [4, 8, 16, 32, 64, 128].map((n) => {
    const values = Float32Array.from({ length: n * n }, random)
    const at = (x: number, y: number) => values[(x % n) + (y % n) * n]
    return (x: number, y: number) => {
      const u = (x * n) / size,
        v = (y * n) / size,
        i = u | 0,
        j = v | 0
      const a = u - i,
        b = v - j
      return (
        ((1 - a) * at(i, j) + a * at(i + 1, j)) * (1 - b) + ((1 - a) * at(i, j + 1) + a * at(i + 1, j + 1)) * b
      )
    }
  })
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = 4 * (x + y * size)
      let sum = 0
      for (const field of fields) sum += field(x, y)
      data[i] = sum * 42.5
      data[i + 1] = random() * 255
      data[i + 2] = Math.min(255, random() * 155 + (x % 3 === 0 ? 53 : 0) + (y % 3 === 0 ? 51 : 0))
      data[i + 3] = 255
    }
  const tex = new T.DataTexture(data, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

export function infectedMaterial(seed: number) {
  if (!faces) {
    faces = new T.TextureLoader().load(atlas, () => {
      loaded.value = 1
    })
    faces.colorSpace = T.SRGBColorSpace
    faces.anisotropy = 4
    grain = weave()
  }
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.81 })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      edgeLight: { value: edgeLight },
      fillLight: { value: fillLight },
      epidermis: { value: faces },
      textureReady: loaded,
      weave: { value: grain },
      variation: { value: seed * 0.34 },
      bloodEffects,
    })
    const vary = 'varying vec3 vTex; varying vec3 vRest; varying vec3 vProjection;\n'
    shader.vertexShader =
      'attribute vec3 complexion;\n' +
      vary +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTex=complexion; vRest=position; vProjection=normal*normal;`,
      )
    shader.fragmentShader =
      vary +
      `
      uniform vec3 edgeLight;
      uniform vec3 fillLight;
      uniform sampler2D epidermis;
      uniform sampler2D weave;
      uniform float variation;
      uniform float textureReady;
      uniform float bloodEffects;
      ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 proj=vProjection/max(dot(vProjection,vec3(1.)),.001);
          vec3 st=vRest*1.67+variation;
          vec3 fibre=texture2D(weave,st.zy).rgb*proj.x+texture2D(weave,st.xz).rgb*proj.y+texture2D(weave,st.xy).rgb*proj.z;
          vec3 grit=texture2D(weave,vec2(st.x-st.z*.64,st.y+st.z*.81)*2.42).rgb;
          float mask=vTex.z*textureReady;
          vec3 skin=texture2D(epidermis,vTex.xy).rgb;
          vec3 worn=diffuseColor.rgb*clamp(.87+2.5*(fibre.r-.5)+1.44*(grit.r-.5)+.46*(fibre.g-.5)+.51*(grit.b-.44),.26,1.34);
          // Cloth around the neck, chest and knees collects dirt and dark stains.
          float marks=smoothstep(.54,.67,fibre.x+.73*(grit.x-.5)+.17*(grit.g-.5));
          float soiled=clamp(1.-vRest.y*1.6,0.,1.)+.55*marks;
          worn*=1.-.45*soiled;
          vec3 rag=vRest-vec3(0.,1.32,.08);
          float stain=1.-smoothstep(.25,.49,length(rag*vec3(1.,.78,1.7)));
          worn=mix(worn,vec3(.111,.011,.015)*(.39+grit.g),marks*stain*bloodEffects*.79*(1.-smoothstep(1.47,1.59,vRest.y)));
          vec3 tone=vec3(.61,.84,.78)+vColor.rgb*1.42;
          diffuseColor.rgb=mix(worn,skin*tone,mask);
          if(max(vColor.r,max(vColor.g,vColor.b))>1.1) diffuseColor.rgb=vColor.rgb;
          `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
          vec3 toward=normalize(vViewPosition);
          float edge=pow(1.-abs(dot(toward,normal)),2.7);
          float lightDir=clamp(dot(vec3(.59,.72,-.21),normal),0.,1.);
          outgoingLight+=edge*(edgeLight*lightDir+fillLight*(1.-lightDir)*.47)*.33;
          outgoingLight+=diffuseColor.rgb*vec3(.88,.96,1.)*(.32+.27*lightDir);
          outgoingLight+=max(vColor.rgb-vec3(1.1),vec3(0.))*.78;
          #include <opaque_fragment>`,
        )
  }
  return mat
}
