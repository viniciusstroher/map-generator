const fs = require("fs")
const path = require("path")
const { PNG } = require("pngjs")

// 5x7 bitmap font for digits 0-9
const DIGIT_GLYPHS = {
  0: ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  3: ["01110", "10001", "00001", "00110", "00001", "10001", "01110"],
  4: ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  5: ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  6: ["01110", "10001", "10000", "11110", "10001", "10001", "01110"],
  7: ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  8: ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  9: ["01110", "10001", "10001", "01111", "00001", "10001", "01110"],
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

/**
 * Writes an RGBA Uint8ClampedArray (width * height * 4) to a PNG file.
 */
function writeRgbaPng(filePath, rgba, width, height) {
  const png = new PNG({ width, height })
  Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength).copy(png.data)
  ensureDir(filePath)
  fs.writeFileSync(filePath, PNG.sync.write(png))
  return filePath
}

function setPixel(data, width, height, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= width || y >= height) return
  const i = (y * width + x) * 4
  data[i] = r
  data[i + 1] = g
  data[i + 2] = b
  data[i + 3] = a
}

function collectDigitPixels(digit, originX, originY, scale) {
  const glyph = DIGIT_GLYPHS[digit]
  if (!glyph) return []

  const pixels = []
  for (let gy = 0; gy < 7; gy++) {
    for (let gx = 0; gx < 5; gx++) {
      if (glyph[gy][gx] !== "1") continue
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          pixels.push([originX + gx * scale + sx, originY + gy * scale + sy])
        }
      }
    }
  }
  return pixels
}

function drawLabel(data, width, height, text, margin, scale) {
  const fill = []
  let x = margin
  const y = margin

  for (const ch of String(text)) {
    if (ch >= "0" && ch <= "9") {
      fill.push(...collectDigitPixels(Number(ch), x, y, scale))
      x += (5 + 1) * scale
    } else {
      x += 2 * scale
    }
  }

  const fillSet = new Set(fill.map(([px, py]) => `${px},${py}`))

  // Outline first (skip fill pixels so neighbors don't erase the digit)
  for (const [px, py] of fill) {
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (ox === 0 && oy === 0) continue
        const key = `${px + ox},${py + oy}`
        if (fillSet.has(key)) continue
        setPixel(data, width, height, px + ox, py + oy, 0, 0, 0, 255)
      }
    }
  }

  // White fill on top
  for (const [px, py] of fill) {
    setPixel(data, width, height, px, py, 255, 255, 255, 255)
  }
}

/**
 * Writes RGBA PNG and paints a Z label in the top-left corner.
 */
function writeLabeledRgbaPng(filePath, rgba, width, height, label) {
  const png = new PNG({ width, height })
  Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength).copy(png.data)

  const scale = Math.max(1, Math.floor(Math.min(width, height) / 48))
  const margin = Math.max(2, scale)
  drawLabel(png.data, width, height, String(label), margin, scale)

  ensureDir(filePath)
  fs.writeFileSync(filePath, PNG.sync.write(png))
  return filePath
}

module.exports = { writeRgbaPng, writeLabeledRgbaPng }
