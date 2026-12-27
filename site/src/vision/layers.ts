/** Fills whatever the picture doesn't cover. The finder expects this grey. */
export const GREY = 'rgb(114, 114, 114)'

/** Splits a canvas into red, green and blue layers for a model. Values go from 0 to 1, then `mean` is taken off and `std` divides. */
export function toLayers(from: OffscreenCanvasRenderingContext2D, mean = [0, 0, 0], std = [1, 1, 1]): Float32Array {
  const { width, height } = from.canvas
  const { data } = from.getImageData(0, 0, width, height)
  const pixels = width * height
  const layers = new Float32Array(3 * pixels)
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < pixels; i++) layers[c * pixels + i] = (data[i * 4 + c] / 255 - mean[c]) / std[c]
  }
  return layers
}
