export const museumConfig = {
  tile: { width: 232, height: 290, gap: 64 },
  drag: { friction: 0.94 },
  wheel: { speed: 1 },
  // How far the canvas zooms out (many pieces at once) and in (one piece large). 1 is the tile's own size.
  zoom: { min: 0.18, max: 2.4, initial: 0.72, step: 1.4 },
}
