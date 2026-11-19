import { test } from 'node:test'
import assert from 'node:assert/strict'
import { alertDialog, confirmDialog, currentDialog, settleDialog, subscribeDialogs } from '../src/services/dialogs.js'
import { constrainCropPan, cropGeometry, zoomAtFrameCenter } from '../src/components/profile-image/cropFrame.js'

test('dialogs queue up and resolve one at a time', async () => {
  let changes = 0
  const unsubscribe = subscribeDialogs(() => changes++)
  const first = confirmDialog('Delete this draft?')
  const second = alertDialog('Saved')
  const shown = currentDialog()
  assert.equal(shown.title, 'Confirm changes')
  assert.equal(shown.destructive, true)
  settleDialog(shown.id + 1, false) // not the front of the queue: ignored
  assert.equal(currentDialog().id, shown.id)
  settleDialog(shown.id, true)
  assert.equal(await first, true)
  assert.equal(currentDialog().title, 'Notice')
  assert.equal(currentDialog().confirmLabel, 'OK')
  settleDialog(currentDialog().id, undefined)
  await second
  assert.equal(currentDialog(), null)
  assert.equal(changes, 4)
  unsubscribe()
})

test('sign-out confirmations get their own wording', () => {
  confirmDialog('Sign out of Plainsight?')
  const shown = currentDialog()
  assert.equal(shown.title, 'Sign out?')
  assert.equal(shown.confirmLabel, 'Sign out')
  settleDialog(shown.id, false)
})

// A stand-in for the cropper: a 300 x 200 frame over a 600 x 400 image.
function fakeEditor({ rotate = 0, left = 0, top = 0, scale = 1 } = {}) {
  const editor = {
    canvas: { left, top, width: 600 * scale, height: 400 * scale, naturalWidth: 600 },
    moves: [],
    zooms: [],
    getContainerData: () => ({ width: 300, height: 200 }),
    getCanvasData: () => editor.canvas,
    getImageData: () => ({ naturalWidth: 600, naturalHeight: 400, rotate }),
    moveTo: (x, y) => editor.moves.push([x, y]),
    zoomTo: (ratio, pivot) => editor.zooms.push([ratio, pivot]),
  }
  return editor
}

test('the smallest zoom still covers the frame, even when rotated', () => {
  assert.equal(cropGeometry(fakeEditor()).minScale, 0.5)
  const rotated = cropGeometry(fakeEditor({ rotate: 90 }))
  // Rotated, the 600 px side must cover the 200 px frame height and the 400 px side its 300 px width.
  assert.ok(Math.abs(rotated.minScale - 0.75) < 1e-9)
})

test('zooming keeps the frame centre fixed', () => {
  const editor = fakeEditor()
  zoomAtFrameCenter(editor, 200)
  assert.deepEqual(editor.zooms, [[1, { x: 150, y: 100 }]])
})

test('panning past an edge is pulled back so the image still covers the frame', () => {
  const inside = fakeEditor({ left: -150, top: -100 })
  constrainCropPan(inside, cropGeometry(inside))
  assert.deepEqual(inside.moves, [])
  const tooFar = fakeEditor({ left: 50, top: -100 })
  constrainCropPan(tooFar, cropGeometry(tooFar))
  assert.equal(tooFar.moves.length, 1)
  assert.ok(Math.abs(tooFar.moves[0][0] - 0) < 1e-9, 'left edge meets the frame edge')
})
