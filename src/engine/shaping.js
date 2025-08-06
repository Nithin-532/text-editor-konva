import hbjs from "harfbuzzjs";
import module from "harfbuzzjs/harfbuzzjs.js"; // Ensure HarfBuzz WASM is loaded
import initHB from "harfbuzzjs/harfbuzzjs.js"; // Import the module initialization function

let hbModule = null;

/**
 * Initialize HarfBuzz WASM module once
 */
export async function initHarfBuzz() {
  if (!hbModule) {
    const newModule = module();
    hbModule = hbjs(newModule);
  }
  return hbModule;
}

/**
 * Load a font into HarfBuzz and return the font object
 */
export async function loadFont(fontUrl) {
  const fontData = await fetch(fontUrl).then((res) => res.arrayBuffer());

  return fontData;
}

/**
 * Shape a given text string using HarfBuzz and a loaded font
 */
// export async function shapeText(text, font, opts = {}) {
//   const hb = await initHarfBuzz();

//   // Create buffer & add text
//   const buffer = hb.createBuffer();
//   buffer.addText(text);
//   buffer.guessSegmentProperties(); // detects script, direction, language

//   // Shape the text
//   buffer.shape(font);

//   // Return glyph info
//   const result = buffer.json(font);

//   buffer.free();

//   return result; // e.g., [{glyph: 'H', cluster:0, x_advance:600,...}, ...]
// }


export async function shapeText(text, hb, fontData, fontSize = 24, options = {}) {
  if (!hb) {
    // If module is not initialized, do it now
    const module = initHB();
    hb = hbjs(module);
  }

  const blob = hb.createBlob(new Uint8Array(fontData));
  const face = hb.createFace(blob, 0);
  const font = hb.createFont(face);

  const defaultFeatures = {
    // Basic features (usually enabled by default)
    'kern': true,    // Kerning
    'liga': true,    // Standard ligatures
    'clig': true,    // Contextual ligatures
    'rlig': true,    // Required ligatures

    // Additional common features
    'dlig': options.discretionaryLigatures || false,  // Discretionary ligatures
    'hlig': options.historicalLigatures || false,     // Historical ligatures
    'calt': options.contextualAlternates !== false,   // Contextual alternates (default true)
    'ccmp': true,    // Glyph composition/decomposition
    'locl': true,    // Localized forms
    'mark': true,    // Mark positioning
    'mkmk': true,    // Mark-to-mark positioning

    // Number formatting
    'lnum': options.liningNums || false,      // Lining numbers
    'onum': options.oldstyleNums || false,    // Oldstyle numbers
    'pnum': options.proportionalNums || false, // Proportional numbers
    'tnum': options.tabularNums || false,     // Tabular numbers

    // Case-sensitive features
    'case': options.caseSensitive || false,   // Case-sensitive forms

    // Small caps
    'smcp': options.smallCaps || false,       // Small capitals
    'c2sc': options.smallCapsFromCaps || false, // Small caps from capitals

    // Stylistic features
    'swsh': options.swash || false,           // Swash
    'cswh': options.contextualSwash || false, // Contextual swash
    'salt': options.stylisticAlternates || false, // Stylistic alternates

    // Fractions
    'frac': options.fractions || false,       // Fractions
    'afrc': options.alternateFractions || false, // Alternate fractions

    // Superscript/subscript
    'sups': options.superscript || false,     // Superscript
    'subs': options.subscript || false,       // Subscript
    'sinf': options.scientificInferiors || false, // Scientific inferiors

    // Ordinals
    'ordn': options.ordinals || false,        // Ordinals

    // Zero
    'zero': options.slashedZero || false,     // Slashed zero
  };

  // Merge with custom features from options
  const features = { ...defaultFeatures, ...(options.features || {}) };

  // Convert features object to HarfBuzz format
  const hbFeatures = [];
  for (const [tag, enabled] of Object.entries(features)) {
    if (enabled) {
      hbFeatures.push({
        tag: tag,
        value: 1,
        start: 0,
        end: -1  // Apply to entire text
      });
    }
  }

  const buffer = hb.createBuffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  buffer.shape(font, hbFeatures);

  const rawGlyphs = buffer.json(font);

  buffer.free();
  font.free();
  face.free();
  blob.free();

  const scale = fontSize / 1000;

  return rawGlyphs.map((g) => {
    const glyph = {
      glyphId: g.g,
      cluster: g.cl,
      advance: (g.ax || 0) * scale,
      dx: (g.dx || 0) * scale,
      dy: (g.dy || 0) * scale,
    };
    return glyph;
  });
}

// Helper function to create feature presets
export const createFeaturePreset = {
  // Basic preset with kerning and standard ligatures
  basic: () => ({
    features: {
      'kern': true,
      'liga': true,
      'clig': true,
      'calt': true,
    }
  }),

  // Rich typography preset
  rich: () => ({
    discretionaryLigatures: true,
    contextualAlternates: true,
    caseSensitive: true,
    features: {
      'kern': true,
      'liga': true,
      'dlig': true,
      'clig': true,
      'calt': true,
      'case': true,
      'ccmp': true,
      'mark': true,
      'mkmk': true,
    }
  }),

  // Numbers-focused preset
  numbers: (style = 'lining') => {
    const base = {
      features: {
        'kern': true,
        'liga': true,
        'calt': true,
      }
    };

    switch (style) {
      case 'oldstyle':
        return { ...base, oldstyleNums: true, proportionalNums: true };
      case 'tabular':
        return { ...base, liningNums: true, tabularNums: true };
      case 'proportional':
      default:
        return { ...base, liningNums: true, proportionalNums: true };
    }
  },

  // Small caps preset
  smallCaps: () => ({
    smallCaps: true,
    smallCapsFromCaps: true,
    caseSensitive: true,
    features: {
      'kern': true,
      'liga': true,
      'smcp': true,
      'c2sc': true,
      'case': true,
    }
  }),
};

