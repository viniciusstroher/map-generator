const fs = require("fs")
const path = require("path")

const otbm2json = require("otbm2json/otbm2json")
const { OTMapGenerator } = require("./OTMapGen")
const { writeLabeledRgbaPng } = require("./lib/writePng")

const DEFAULT_CONFIG = {
  SEED: "",
  WIDTH: 256,
  HEIGHT: 256,
  VERSION: "10.98",
  TERRAIN_ONLY: false,
  GENERATION: {
    NOISE_INCREMENT: 1,
    ISLAND_DISTANCE_DECREMENT: 0.92,
    ISLAND_DISTANCE_EXPONENT: 0.25,
    CAVE_DEPTH: 20,
    CAVE_ROUGHNESS: 0.45,
    CAVE_CHANCE: 0.09,
    SAND_BIOME: true,
    EUCLIDEAN: false,
    SMOOTH_COASTLINE: true,
    ADD_CAVES: true,
    WATER_LEVEL: 2,
    EXPONENT: 1.4,
    LINEAR: 6,
    MOUNTAIN_TYPE: "MOUNTAIN",
    FREQUENCIES: [
      { f: 1, weight: 0.3 },
      { f: 2, weight: 0.2 },
      { f: 4, weight: 0.2 },
      { f: 8, weight: 0.125 },
      { f: 16, weight: 0.1 },
      { f: 32, weight: 0.05 },
      { f: 64, weight: 0.0025 },
    ],
  },
}

function resolveOutputPaths(inputArg, outDir, name) {
  if (!inputArg) {
    const folder = path.join(outDir, name)
    return {
      folder,
      name,
      otbmPath: path.join(folder, `${name}.otbm`),
    }
  }

  const resolved = path.resolve(inputArg)

  if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
    const base = path.basename(resolved)
    return {
      folder: resolved,
      name: base,
      otbmPath: path.join(resolved, `${base}.otbm`),
    }
  }

  if (resolved.toLowerCase().endsWith(".otbm")) {
    const base = path.basename(resolved, path.extname(resolved))
    const parent = path.dirname(resolved)
    const folder =
      path.basename(parent) === base ? parent : path.join(parent, base)
    return {
      folder,
      name: base,
      otbmPath: path.join(folder, `${base}.otbm`),
    }
  }

  const base = path.basename(resolved)
  return {
    folder: resolved,
    name: base,
    otbmPath: path.join(resolved, `${base}.otbm`),
  }
}

function parseArgs(argv) {
  const args = {
    seed: Date.now() % 65536,
    width: 256,
    height: 256,
    outDir: path.join(__dirname, "output"),
    name: "map",
    input: null,
    noCaves: false,
    widthSet: false,
    heightSet: false,
  }

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--seed" && argv[i + 1]) args.seed = Number(argv[++i])
    else if (a === "--width" && argv[i + 1]) {
      args.width = Number(argv[++i])
      args.widthSet = true
    } else if (a === "--height" && argv[i + 1]) {
      args.height = Number(argv[++i])
      args.heightSet = true
    } else if (a === "--out" && argv[i + 1]) args.outDir = path.resolve(argv[++i])
    else if (a === "--name" && argv[i + 1]) args.name = String(argv[++i])
    else if ((a === "--in" || a === "--input") && argv[i + 1]) {
      args.input = argv[++i]
    } else if (a === "--no-caves") args.noCaves = true
    else if (a === "--help" || a === "-h") {
      printHelp()
      process.exit(0)
    }
  }

  const paths = resolveOutputPaths(args.input, args.outDir, args.name)
  args.folder = paths.folder
  args.name = paths.name
  args.otbmPath = paths.otbmPath

  return args
}

function printHelp() {
  console.log(`Usage: node index.js [options]

Options:
  --in, --input <path>  Output folder or .otbm path (default: ./output/map)
                        If .otbm missing → create. If present → iterate.
  --seed <n>            Noise seed (default: random)
  --width <n>           Map width when creating (default: 256)
  --height <n>          Map height when creating (default: 256)
  --out <dir>           Parent output directory if --in omitted (default: ./output)
  --name <base>         Folder/file basename if --in omitted (default: map)
  --no-caves            Skip cave erosion
  -h, --help            Show help

Writes into a folder named after the output:
  <folder>/<name>.otbm
  <folder>/<name>_z<z>.png   (minimap colors; only non-empty Z)
`)
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj))
}

function writeMinimapPreviews(folder, mapName, layerPreviews, width, height) {
  const written = []
  for (const layer of layerPreviews) {
    if (!layer.hasContent || !layer.rgba) continue
    const filePath = path.join(folder, `${mapName}_z${layer.z}.png`)
    writeLabeledRgbaPng(filePath, layer.rgba, width, height, layer.z)
    written.push(filePath)
  }
  return written
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const config = deepClone(DEFAULT_CONFIG)

  config.SEED = args.seed
  config.WIDTH = args.width
  config.HEIGHT = args.height
  if (args.noCaves) {
    config.GENERATION.ADD_CAVES = false
  }

  const otbmPath = args.otbmPath
  fs.mkdirSync(args.folder, { recursive: true })

  const generator = new OTMapGenerator()
  let result

  if (fs.existsSync(otbmPath)) {
    console.log(`[mapGen] Input exists → iterating on ${otbmPath}`)
    const mapJson = otbm2json.read(otbmPath)

    if (args.widthSet || args.heightSet) {
      console.log(
        `[mapGen] Note: --width/--height ignored on iterate (using map ${mapJson.data.mapWidth}x${mapJson.data.mapHeight})`
      )
    }

    result = generator.iterateWithPreview(mapJson, config)
  } else {
    console.log(
      `[mapGen] Input missing → creating ${config.WIDTH}x${config.HEIGHT} seed=${config.SEED} caves=${config.GENERATION.ADD_CAVES}`
    )
    result = generator.generateWithPreview(config)
  }

  fs.writeFileSync(otbmPath, Buffer.from(result.otbm))

  const pngPaths = writeMinimapPreviews(
    args.folder,
    args.name,
    result.layerPreviews,
    result.width,
    result.height
  )

  const elapsed = ((Date.now() - generator._initialized) / 1000).toFixed(1)
  console.log(`[mapGen] Mode: ${result.mode}`)
  console.log(`[mapGen] Folder: ${args.folder}`)
  console.log(`[mapGen] Wrote ${otbmPath}`)
  for (const pngPath of pngPaths) {
    console.log(`[mapGen] Wrote ${pngPath}`)
  }
  console.log(`[mapGen] Done in ${elapsed}s`)
}

if (require.main === module) {
  main()
}

module.exports = { parseArgs, main, resolveOutputPaths }
