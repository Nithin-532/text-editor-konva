import { shapeText, getFontMetrics } from "./shaping";

/**
 * Compute layout for a document JSON using opentype.js
 */
export async function computeLayout(documentData, fontInfo, hb) {
  const {
    frameWidth = 800,
    frameHeight = 600,
    columns = 1,
    columnGap = 20,
    margins = { top: 20, right: 20, bottom: 20, left: 20 }
  } = documentData;
  
  // Calculate column dimensions
  const availableWidth = frameWidth - margins.left - margins.right;
  const columnWidth = (availableWidth - (columns - 1) * columnGap) / columns;
  
  let allGlyphs = [];
  let currentColumn = 0;
  let currentX = margins.left;
  let currentY = margins.top;
  
  // Helper to get column start X position
  const getColumnX = (col) => margins.left + col * (columnWidth + columnGap);
  
  // Process each paragraph
  for (let paraIndex = 0; paraIndex < documentData.paragraphs.length; paraIndex++) {
    const paragraph = documentData.paragraphs[paraIndex];
    const paraStyle = paragraph.paragraphStyle || {};
    
    // Get paragraph metrics from first text run
    const firstRun = paragraph.textRuns[0];
    const defaultFontSize = firstRun?.style?.fontSize || 18;
    const fontMetrics = getFontMetrics(fontInfo, defaultFontSize);
    
    // Calculate line height
    const lineHeight = paraStyle.lineHeight || fontMetrics.lineHeight;
    const paragraphSpacing = paraStyle.spaceBefore || 0;
    const firstLineIndent = paraStyle.firstLineIndent || 0;
    
    // Add paragraph spacing
    if (paraIndex > 0) {
      currentY += paragraphSpacing;
    }
    
    // Layout paragraph
    const paraResult = await layoutParagraph(
      paragraph,
      fontInfo,
      hb,
      {
        startX: currentX,
        startY: currentY,
        columnWidth: columnWidth,
        lineHeight: lineHeight,
        firstLineIndent: firstLineIndent,
        align: paraStyle.align || 'left',
        justify: paraStyle.justify || false
      }
    );
    
    // Check if paragraph fits in current column
    const paraHeight = paraResult.height;
    const availableHeight = frameHeight - margins.bottom - currentY;
    
    if (paraHeight > availableHeight && currentColumn < columns - 1) {
      // Move to next column
      currentColumn++;
      currentX = getColumnX(currentColumn);
      currentY = margins.top;
      
      // Re-layout paragraph in new column
      const newParaResult = await layoutParagraph(
        paragraph,
        fontInfo,
        hb,
        {
          startX: currentX,
          startY: currentY,
          columnWidth: columnWidth,
          lineHeight: lineHeight,
          firstLineIndent: firstLineIndent,
          align: paraStyle.align || 'left',
          justify: paraStyle.justify || false
        }
      );
      
      allGlyphs.push(...newParaResult.glyphs);
      currentY = newParaResult.finalY;
    } else {
      allGlyphs.push(...paraResult.glyphs);
      currentY = paraResult.finalY;
    }
    
    // Add space after paragraph
    const spaceAfter = paraStyle.spaceAfter || lineHeight * 0.5;
    currentY += spaceAfter;
  }
  
  return {
    glyphs: allGlyphs,
    totalHeight: currentY,
    columnWidth: columnWidth,
    columns: currentColumn + 1,
    frameWidth,
    frameHeight
  };
}

/**
 * Layout a single paragraph with proper line breaking
 */
async function layoutParagraph(paragraph, fontInfo, hb, options) {
  const {
    startX,
    startY,
    columnWidth,
    lineHeight,
    firstLineIndent = 0,
    align = 'left',
    justify = false
  } = options;
  
  let glyphs = [];
  let currentY = startY;
  let lines = [];
  
  // Collect all text runs with their styles
  let allRuns = [];
  for (const run of paragraph.textRuns) {
    const fontSize = run.style?.fontSize || 18;
    const typographyOptions = getTypographyOptions(run.style);
    
    // Shape the text run
    const shapedGlyphs = await shapeText(run.text, hb, fontInfo, fontSize, typographyOptions);
    
    allRuns.push({
      glyphs: shapedGlyphs,
      style: run.style || {},
      text: run.text
    });
  }
  
  // Break into lines
  lines = breakIntoLines(allRuns, columnWidth, firstLineIndent);
  
  // Position each line
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];
    const isFirstLine = lineIndex === 0;
    const isLastLine = lineIndex === lines.length - 1;
    
    // Calculate line positioning
    const lineStartX = startX + (isFirstLine ? firstLineIndent : 0);
    const availableWidth = columnWidth - (isFirstLine ? firstLineIndent : 0);
    
    // Position glyphs in line
    const lineGlyphs = positionLineGlyphs(
      line,
      lineStartX,
      currentY,
      availableWidth,
      align,
      justify && !isLastLine
    );
    
    glyphs.push(...lineGlyphs);
    currentY += lineHeight;
  }
  
  return {
    glyphs: glyphs,
    height: currentY - startY,
    finalY: currentY,
    lineCount: lines.length
  };
}

/**
 * Break text runs into lines based on available width
 */
function breakIntoLines(runs, columnWidth, firstLineIndent) {
  const lines = [];
  let currentLine = [];
  let currentLineWidth = 0;
  let isFirstLine = true;
  
  for (const run of runs) {
    const glyphs = run.glyphs;
    let wordStart = 0;
    
    // Process each glyph
    for (let i = 0; i <= glyphs.length; i++) {
      const glyph = glyphs[i];
      const isSpace = glyph?.char === ' ';
      const isEnd = i === glyphs.length;
      
      if (isSpace || isEnd) {
        // End of word - check if it fits
        const word = glyphs.slice(wordStart, i);
        const wordWidth = word.reduce((w, g) => w + g.advance, 0);
        const availableWidth = columnWidth - (isFirstLine ? firstLineIndent : 0);
        
        if (currentLineWidth + wordWidth > availableWidth && currentLine.length > 0) {
          // Start new line
          lines.push(currentLine);
          currentLine = [...word];
          currentLineWidth = wordWidth;
          isFirstLine = false;
        } else {
          // Add to current line
          currentLine.push(...word);
          currentLineWidth += wordWidth;
        }
        
        // Add space if not at end
        if (isSpace) {
          currentLine.push(glyph);
          currentLineWidth += glyph.advance;
        }
        
        wordStart = i + 1;
      }
    }
  }
  
  // Add final line
  if (currentLine.length > 0) {
    lines.push(currentLine);
  }
  
  return lines;
}

/**
 * Position glyphs within a line
 */
function positionLineGlyphs(lineGlyphs, startX, baselineY, availableWidth, align, justify) {
  if (lineGlyphs.length === 0) return [];
  
  const totalAdvance = lineGlyphs.reduce((sum, g) => sum + g.advance, 0);
  let x = startX;
  let extraSpacing = 0;
  
  // Calculate alignment
  if (align === 'center') {
    x = startX + (availableWidth - totalAdvance) / 2;
  } else if (align === 'right') {
    x = startX + availableWidth - totalAdvance;
  } else if (justify && lineGlyphs.length > 1) {
    const spaceCount = lineGlyphs.filter(g => g.char === ' ').length;
    if (spaceCount > 0) {
      extraSpacing = (availableWidth - totalAdvance) / spaceCount;
    }
  }
  
  // Position each glyph
  const positionedGlyphs = [];
  for (const glyph of lineGlyphs) {
    const fontMetrics = getFontMetrics({ otFont: { unitsPerEm: 1000, ascender: 800, descender: -200 } }, glyph.fontSize);
    
    positionedGlyphs.push({
      ...glyph,
      x: x + glyph.xOffset,
      y: baselineY + fontMetrics.baseline + glyph.yOffset,
    });
    
    x += glyph.advance;
    
    // Add extra spacing for justification
    if (justify && glyph.char === ' ') {
      x += extraSpacing;
    }
  }
  
  return positionedGlyphs;
}

/**
 * Convert style options to typography options for HarfBuzz
 */
function getTypographyOptions(style = {}) {
  const options = {};
  
  if (style.smallCaps) {
    options.smallCaps = true;
    options.smallCapsFromCaps = true;
  }
  
  if (style.ligatures === false) {
    options.features = { 'liga': false, 'clig': false };
  }
  
  if (style.kerning === false) {
    options.features = { ...options.features, 'kern': false };
  }
  
  // Add more style mappings as needed
  
  return options;
}
