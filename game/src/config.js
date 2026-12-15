// Spot the Difference - Configuration
// All tuning numbers, colors, and level definitions in one place.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Logical playfield (each image is half width)
export const IMG_W = 600;
export const IMG_H = 500;
export const IMG_X_LEFT = (CANVAS_W - IMG_W * 2 - 40) / 2;
export const IMG_X_RIGHT = IMG_X_LEFT + IMG_W + 40;
export const IMG_Y = (CANVAS_H - IMG_H) / 2;

// Marker radius when a difference is found
export const MARKER_R = 18;

// Levels: each defines how many differences and the scene complexity
export const LEVELS = [
  { name: 'Easy', diffCount: 5, seedOffset: 0, bgComplexity: 0.3, elementCount: 12 },
  { name: 'Medium', diffCount: 8, seedOffset: 1000, bgComplexity: 0.5, elementCount: 18 },
  { name: 'Hard', diffCount: 12, seedOffset: 2000, bgComplexity: 0.7, elementCount: 24 },
];

export const PALETTE = {
  backdrop: '#0f1115',
  panelBg: 'rgba(15,17,21,0.95)',
  panelBorder: '#2a2f3a',
  textPrimary: '#eef1f5',
  textMuted: '#8b93a3',
  accentGreen: '#4f4',
  accentOrange: '#f84',
  accentBlue: '#4fc3f7',
  markerFound: '#4f4',
  markerRing: '#2a4a2a',
  markerPulse: '#8f8',
  btnBg: '#1e222a',
  btnBorder: '#3a3f4a',
  btnHover: '#2a2f3a',
  btnActive: '#2a4a2a',
  btnActiveBorder: '#4f4',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// Screenshot scene names
export const SHOT_SCENES = ['start', 'play', 'levelup', 'end'];

// Best score key (stores best level reached)
export const BEST_KEY = 'spot-diff.best-level';