/** Same tile as public/demo/noise.svg; inlined so satori needs no fetch. */
const NOISE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="4" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>';

export const NOISE_URI = `data:image/svg+xml;base64,${btoa(NOISE_SVG)}`;
