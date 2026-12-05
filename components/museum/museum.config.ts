export const museumConfig = {
  tile: { width: 232, height: 290, gap: 64 },
  drag: { friction: 0.94 },
  wheel: { speed: 1 },
  // How far the canvas zooms out (many pieces at once) and in (one piece large). 1 is the tile's own size.
  // touchMemoryBudget caps how far a phone or tablet zooms out: the most bytes the drawn wall and its
  // pieces may take there (about 0.27 to 0.3 on a 390 px phone). Lower it if phones reload the page,
  // raise it to let them zoom further out; desktops ignore it.
  zoom: { min: 0.18, max: 2.4, initial: 0.72, step: 1.4, touchMemoryBudget: 240_000_000 },
  // How the wall dissolves into black at the edges of the screen.
  vignette: {
    on: true,
    sides: 192, // px the left and right edges take to fade
    topBottom: 138, // px the top and bottom edges take to fade
    edge: 0.24, // how much of a piece still shows at the very edge: 0 is black, 1 is no fade
    curve: 0.69, // how the fade falls: low is an even ramp, high keeps pieces bright until close to the edge
    corners: 0.94, // extra darkness in the corners: 0 none, 1 black
    cornerReach: 61, // % from the centre where the corner darkening begins
  },
}

export type Vignette = typeof museumConfig.vignette
