import hbjs from "harfbuzzjs";
import opentype from "opentype.js";
import module from "harfbuzzjs/harfbuzzjs.js"

let hbModule = null;
let fontCache = new Map();

/**
 * Initialize HarfBuzz WASM module
 */
export async function initHarfBuzz() {
  if (!hbModule) {
    // Load the WASM module
    const Module = module();

    // Initialize HarfBuzz
    const hb = hbjs(Module);
    hbModule = hb;
  }
  return hbModule;
}

/**
 * Load font for both HarfBuzz and OpenType.js
 */
export async function loadFont(fontUrl) {
  if (fontCache.has(fontUrl)) {
    return fontCache.get(fontUrl);
  }

  try {
    // Load font data
    const fontData = await fetch(fontUrl).then(res => res.arrayBuffer());

    // Load with OpenType.js for glyph paths
    const otFont = await opentype.load(fontUrl);

    const fontInfo = {
      data: fontData,
      otFont: otFont,
      url: fontUrl
    };

    fontCache.set(fontUrl, fontInfo);
    return fontInfo;
  } catch (error) {
    console.error('Failed to load font:', error);
    throw error;
  }
}

/**
 * Shape text using HarfBuzz and get glyph paths from OpenType.js
 */
export async function shapeText(text, hb, fontInfo, fontSize = 24, options = {}) {
  const { data: fontData, otFont } = fontInfo;

  // Create HarfBuzz font
  const blob = hb.createBlob(new Uint8Array(fontData));
  const face = hb.createFace(blob, 0);
  const font = hb.createFont(face);

  // Set font size
  font.setScale(fontSize * 64, fontSize * 64); // HarfBuzz uses 26.6 fixed point

  // Configure OpenType features
  const features = createHarfBuzzFeatures(options);

  // Create buffer and shape text
  const buffer = hb.createBuffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();

  // Shape with features
  buffer.shape(font, features);

  // Get shaped results
  const glyphInfos = buffer.json(font);

  console.log('HarfBuzz shaped glyphs:', glyphInfos);

  // Convert to our format with OpenType.js paths
  const scale = fontSize / otFont.unitsPerEm;
  const shapedGlyphs = [];

  for (let i = 0; i < glyphInfos.length; i++) {
    const info = glyphInfos[i];
    const glyphId = info.g;
    const cluster = info.cl;
    const advance = (info.ax || 0) / 64; // Convert from 26.6 fixed point
    const xOffset = (info.dx || 0) / 64;
    const yOffset = (info.dy || 0) / 64;

    // Get glyph from OpenType.js
    const glyph = otFont.glyphs.glyphs[glyphId];

    if (glyph) {
      // Get SVG path
      const path = glyph.getPath(0, 0, fontSize);
      const pathData = path.toPathData();

      shapedGlyphs.push({
        glyphId: glyphId,
        cluster: cluster,
        advance: advance,
        xOffset: xOffset,
        yOffset: yOffset,
        pathData: pathData,
        char: text[cluster] || '',
        fontSize: fontSize,
        glyph: glyph,
        // Font metrics
        ascender: otFont.ascender * scale,
        descender: otFont.descender * scale,
        lineHeight: (otFont.ascender - otFont.descender + (otFont.lineGap || 0)) * scale,
      });
    }
  }

  // Cleanup HarfBuzz objects
  buffer.free();
  font.free();
  face.free();
  blob.free();

  return shapedGlyphs;
}

/**
 * Create HarfBuzz feature array from options
 */
function createHarfBuzzFeatures(options = {}) {
  const defaultFeatures = {
    // Basic features
    'kern': true,    // Kerning
    'liga': true,    // Standard ligatures
    'clig': true,    // Contextual ligatures
    'rlig': true,    // Required ligatures
    'calt': true,    // Contextual alternates
    'ccmp': true,    // Glyph composition/decomposition
    'locl': true,    // Localized forms
    'mark': true,    // Mark positioning
    'mkmk': true,    // Mark-to-mark positioning

    // Advanced features (opt-in)
    'dlig': options.discretionaryLigatures || false,
    'hlig': options.historicalLigatures || false,
    'swsh': options.swash || false,
    'cswh': options.contextualSwash || false,
    'salt': options.stylisticAlternates || false,
    'smcp': options.smallCaps || false,
    'c2sc': options.smallCapsFromCaps || false,
    'case': options.caseSensitive || false,
    'frac': options.fractions || false,
    'sups': options.superscript || false,
    'subs': options.subscript || false,
    'ordn': options.ordinals || false,
    'zero': options.slashedZero || false,

    // Number styles
    'lnum': options.liningNums || false,
    'onum': options.oldstyleNums || false,
    'pnum': options.proportionalNums || false,
    'tnum': options.tabularNums || false,
  };

  // Merge with custom features
  const features = { ...defaultFeatures, ...(options.features || {}) };

  // Convert to HarfBuzz format
  const hbFeatures = [];
  for (const [tag, enabled] of Object.entries(features)) {
    if (enabled) {
      hbFeatures.push({
        tag: tag,
        value: 1,
        start: 0,
        end: -1
      });
    }
  }

  return hbFeatures;
}

/**
 * Get font metrics for layout calculations
 */
export function getFontMetrics(fontInfo, fontSize) {
  const { otFont } = fontInfo;
  const scale = fontSize / otFont.unitsPerEm;

  return {
    fontSize: fontSize,
    unitsPerEm: otFont.unitsPerEm,
    scale: scale,
    ascender: otFont.ascender * scale,
    descender: otFont.descender * scale,
    lineGap: (otFont.lineGap || 0) * scale,
    lineHeight: (otFont.ascender - otFont.descender + (otFont.lineGap || 0)) * scale,
    capHeight: (otFont.tables?.os2?.sCapHeight || otFont.ascender * 0.7) * scale,
    xHeight: (otFont.tables?.os2?.sxHeight || otFont.ascender * 0.5) * scale,
    baseline: otFont.ascender * scale, // Distance from top to baseline
  };
}

/**
 * Feature presets for common typography styles
 */
export const TypographyPresets = {
  basic: {
    features: {
      'kern': true,
      'liga': true,
      'calt': true,
    }
  },

  rich: {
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
    }
  },

  smallCaps: {
    smallCaps: true,
    smallCapsFromCaps: true,
    caseSensitive: true,
  },

  numbers: {
    liningNums: true,
    proportionalNums: true,
  }
};
