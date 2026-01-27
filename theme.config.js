/** @type {const} */
const themeColors = {
  // Charirat brand colors - Green (from footprints) and Brown (from text)
  primary: { light: '#4A7C59', dark: '#5D9A6B' },      // Forest green from logo
  secondary: { light: '#6B4423', dark: '#8B5A2B' },    // Brown from logo text
  background: { light: '#ffffff', dark: '#1A1A1A' },
  surface: { light: '#F5F7F5', dark: '#252525' },      // Slight green tint
  foreground: { light: '#2D2D2D', dark: '#F5F5F5' },
  muted: { light: '#6B7B6E', dark: '#9CA89E' },        // Muted green
  border: { light: '#D4DED6', dark: '#3D4D3F' },       // Green-tinted border
  success: { light: '#4A7C59', dark: '#5D9A6B' },      // Same as primary (green)
  warning: { light: '#C4883A', dark: '#D4A04A' },      // Warm brown/amber
  error: { light: '#C45C4A', dark: '#D47A6A' },        // Earthy red
};

module.exports = { themeColors };
