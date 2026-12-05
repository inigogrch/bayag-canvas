import { BLUR, COVER, FINISH, KUWAHARA, TENSOR, VERTEX } from './shaders'

export interface PaintSettings {
  /** Brush size in canvas px. */
  radius: number
  /** How strongly strokes stretch along edges (higher = rounder). */
  alpha: number
  hardness: number
  sharpness: number
  /** Tone steps; 0 turns banding off. */
  levels: number
  saturation: number
  grain: number
  /** How many times the brush goes over the image; more = broader, flatter swatches. */
  passes: number
  /** How raised the paint looks (0 = flat). */
  depth: number
  /** Where the light comes from, in degrees (0 = right, 90 = top). */
  lightAngle: number
}

type Program = { program: WebGLProgram; uniform: (name: string) => WebGLUniformLocation | null }
type Target = { texture: WebGLTexture; framebuffer: WebGLFramebuffer }

/**
 * Paints one image onto a canvas with the painterly filter. Framework-free: create it with a
 * canvas and an image, call `paint(settings)` as often as needed, `dispose()` when done.
 * Returns null where WebGL2 is not available.
 */
export function createPainter(canvas: HTMLCanvasElement, image: HTMLImageElement, cover: { w: number; h: number }) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true })
  if (!gl) return null
  const halfFloat = !!gl.getExtension('EXT_color_buffer_float')
  const W = canvas.width
  const H = canvas.height

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed to compile')
    return shader
  }
  const vertex = compile(gl.VERTEX_SHADER, VERTEX)
  const programs: WebGLProgram[] = []
  const make = (fragment: string): Program => {
    const program = gl.createProgram()!
    gl.attachShader(program, vertex)
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment))
    gl.bindAttribLocation(program, 0, 'aPos')
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Shader failed to link')
    programs.push(program)
    return { program, uniform: (name) => gl.getUniformLocation(program, name) }
  }

  const cover_ = make(COVER)
  const tensor = make(TENSOR)
  const blur = make(BLUR)
  const kuwahara = make(KUWAHARA)
  const finish = make(FINISH)

  // One triangle that covers the whole canvas.
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  const textures: WebGLTexture[] = []
  const texture = (w: number, h: number, float: boolean, data: TexImageSource | null = null) => {
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (data) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data)
    } else if (float) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    }
    textures.push(t)
    return t
  }
  const framebuffers: WebGLFramebuffer[] = []
  const target = (float: boolean): Target => {
    const t = texture(W, H, float)
    const framebuffer = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    framebuffers.push(framebuffer)
    return { texture: t, framebuffer }
  }

  const source = texture(image.naturalWidth, image.naturalHeight, false, image)
  const base = target(false)
  const tensorA = target(halfFloat)
  const tensorB = target(halfFloat)
  const painted = target(false)
  const paintedB = target(false)

  const draw = (p: Program, out: Target | null, inputs: WebGLTexture[], set: () => void) => {
    gl.useProgram(p.program)
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.framebuffer : null)
    gl.viewport(0, 0, W, H)
    inputs.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, t)
    })
    set()
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  // Crop like object-fit: cover, so the painting lines up with the photo beneath it.
  const imgRatio = image.naturalWidth / image.naturalHeight
  const boxRatio = cover.w / cover.h
  const crop = imgRatio > boxRatio ? { x: boxRatio / imgRatio, y: 1 } : { x: 1, y: imgRatio / boxRatio }

  // Passes that do not depend on the brush size run once.
  draw(cover_, base, [source], () => {
    gl.uniform1i(cover_.uniform('uImage'), 0)
    gl.uniform2f(cover_.uniform('uCropMin'), 0.5 - crop.x / 2, 0.5 - crop.y / 2)
    gl.uniform2f(cover_.uniform('uCropMax'), 0.5 + crop.x / 2, 0.5 + crop.y / 2)
  })
  draw(tensor, tensorA, [base.texture], () => {
    gl.uniform1i(tensor.uniform('uTex'), 0)
    gl.uniform2f(tensor.uniform('uTexel'), 1 / W, 1 / H)
  })
  draw(blur, tensorB, [tensorA.texture], () => {
    gl.uniform1i(blur.uniform('uTex'), 0)
    gl.uniform2f(blur.uniform('uDir'), 1 / W, 0)
  })
  draw(blur, tensorA, [tensorB.texture], () => {
    gl.uniform1i(blur.uniform('uTex'), 0)
    gl.uniform2f(blur.uniform('uDir'), 0, 1 / H)
  })

  const seed = Math.random() * 100

  return {
    paint(s: PaintSettings) {
      // Each pass paints over the last; directions still come from the original image.
      const passes = Math.max(1, Math.round(s.passes))
      let input = base
      let out = painted
      for (let k = 0; k < passes; k++) {
        draw(kuwahara, out, [input.texture, tensorA.texture], () => {
          gl.uniform1i(kuwahara.uniform('uTex'), 0)
          gl.uniform1i(kuwahara.uniform('uTensor'), 1)
          gl.uniform2f(kuwahara.uniform('uTexel'), 1 / W, 1 / H)
          gl.uniform1f(kuwahara.uniform('uRadius'), Math.max(1, s.radius))
          gl.uniform1f(kuwahara.uniform('uAlpha'), s.alpha)
          gl.uniform1f(kuwahara.uniform('uHardness'), s.hardness)
          gl.uniform1f(kuwahara.uniform('uSharpness'), s.sharpness)
        })
        input = out
        out = out === painted ? paintedB : painted
      }
      draw(finish, null, [input.texture], () => {
        gl.uniform1i(finish.uniform('uTex'), 0)
        gl.uniform2f(finish.uniform('uSize'), W, H)
        gl.uniform1f(finish.uniform('uLevels'), s.levels)
        gl.uniform1f(finish.uniform('uSaturation'), s.saturation)
        gl.uniform1f(finish.uniform('uGrain'), s.grain)
        gl.uniform1f(finish.uniform('uSeed'), seed)
        gl.uniform1f(finish.uniform('uDepth'), s.depth)
        gl.uniform1f(finish.uniform('uLight'), (s.lightAngle * Math.PI) / 180)
      })
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t))
      framebuffers.forEach((f) => gl.deleteFramebuffer(f))
      programs.forEach((p) => gl.deleteProgram(p))
      gl.deleteShader(vertex)
      gl.deleteBuffer(buffer)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
