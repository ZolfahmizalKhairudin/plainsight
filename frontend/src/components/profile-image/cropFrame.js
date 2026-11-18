// Geometry for the fixed crop frame: zoom limits, zooming about the centre and keeping the
// (possibly rotated) image covering the whole frame while panning.

export const MIN_ZOOM = 100
export const MAX_ZOOM = 300
export const ARROW_PAN = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }

export function cropGeometry(editor) {
  const frame = editor.getContainerData()
  const canvas = editor.getCanvasData()
  const { naturalWidth, naturalHeight, rotate = 0 } = editor.getImageData()
  const angle = (rotate * Math.PI) / 180
  const cosine = Math.cos(angle),
    sine = Math.sin(angle)
  // Project the fixed frame onto the rotated image axes to keep every corner covered.
  const projectedWidth = frame.width * Math.abs(cosine) + frame.height * Math.abs(sine)
  const projectedHeight = frame.width * Math.abs(sine) + frame.height * Math.abs(cosine)
  return {
    frame,
    canvas,
    cosine,
    sine,
    naturalWidth,
    naturalHeight,
    projectedWidth,
    projectedHeight,
    minScale: Math.max(projectedWidth / naturalWidth, projectedHeight / naturalHeight),
    scale: canvas.width / canvas.naturalWidth,
  }
}

export function zoomAtFrameCenter(editor, percent) {
  const { frame, minScale } = cropGeometry(editor)
  editor.zoomTo((minScale * percent) / 100, { x: frame.width / 2, y: frame.height / 2 })
}

export function constrainCropPan(editor, geometry) {
  const { frame, canvas, cosine, sine, naturalWidth, naturalHeight, projectedWidth, projectedHeight, scale } = geometry
  const x = canvas.left + (canvas.width - frame.width) / 2
  const y = canvas.top + (canvas.height - frame.height) / 2
  const limitX = Math.max(0, (naturalWidth * scale - projectedWidth) / 2)
  const limitY = Math.max(0, (naturalHeight * scale - projectedHeight) / 2)
  const u = Math.max(-limitX, Math.min(limitX, cosine * x + sine * y))
  const v = Math.max(-limitY, Math.min(limitY, -sine * x + cosine * y))
  const left = (frame.width - canvas.width) / 2 + cosine * u - sine * v
  const top = (frame.height - canvas.height) / 2 + sine * u + cosine * v
  if (Math.abs(left - canvas.left) > 0.05 || Math.abs(top - canvas.top) > 0.05) editor.moveTo(left, top)
}
