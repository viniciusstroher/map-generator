# mapGen

Gerador procedural de terreno OTBM (baseado no [OTMapGen](https://github.com/Inconcessus/OTMapGen) + [otbm2json](https://github.com/Inconcessus/OTBM2JSON)), sem map editor.

No fim da geração grava uma pasta com o `.otbm` e um PNG por Z com cores de minimap, com o número do floor na imagem.

## Setup

```bash
cd mapGen
npm install
```

## Uso

```bash
# cria output/map/ se não existir; se existir, itera em cima
npm run generate

# mais rápido (128x128, sem caves)
npm run generate:fast

# escolher o nome/pasta de output
node index.js --in ./output/island --seed 42 --width 256 --height 256

# segunda passada no mesmo mapa
node index.js --in ./output/island --seed 99
```

Comportamento do `--in`:

- **`.otbm` não existe** → cria o mapa do zero
- **`.otbm` existe** → carrega e itera (mais caves + re-clutter), mantendo o tamanho

## Opções

| Flag | Default | Descrição |
|------|---------|-----------|
| `--in` / `--input` | `./output/map` | Pasta ou caminho `.otbm` (criar ou iterar) |
| `--seed` | aleatório | Seed do noise |
| `--width` / `--height` | 256 | Tamanho ao **criar** (ignorado na iteração) |
| `--out` | `./output` | Pasta pai se `--in` for omitido |
| `--name` | `map` | Nome da pasta/arquivo se `--in` for omitido |
| `--no-caves` | off | Sem erosão de caves |

## Saída

```
output/island/
  island.otbm
  island_z5.png   ← minimap; só floors com tiles
  island_z6.png
  island_z7.png
```

## Notas

- Só gera **cenário** (água, grama, areia, montanha, clutter). Sem NPCs/monstros.
- Preview PNG usa cores de minimap (Node/`pngjs`).
- Na iteração, towns/waypoints do OTBM são preservados; tiles de terreno são reconstruídos.
