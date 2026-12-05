export const museumConfig = {
  tile: { width: 232, height: 290, gap: 64 },
  drag: { friction: 0.94 },
  wheel: { speed: 1 },
  // How far the canvas zooms out (many pieces at once) and in (one piece large). 1 is the tile's own size.
  zoom: { min: 0.18, max: 2.4, initial: 0.72, step: 1.4 },
  // How the wall dissolves into black at the edges of the screen. Tuned live with the dials in development.
  vignette: {
    on: true,
    sides: 96, // px the left and right edges take to fade
    topBottom: 128, // px the top and bottom edges take to fade
    edge: 0, // how much of a piece still shows at the very edge: 0 is black, 1 is no fade
    curve: 0.55, // how the fade falls: low is an even ramp, high keeps pieces bright until close to the edge
    corners: 0.5, // extra darkness in the corners: 0 none, 1 black
    cornerReach: 62, // % from the centre where the corner darkening begins
  },
}

export type Vignette = typeof museumConfig.vignette
