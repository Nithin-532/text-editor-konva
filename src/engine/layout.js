import { createFeaturePreset, shapeText } from "./shaping";

/**
 * Compute layout for a document JSON
 * Supports multi-column, basic flow (no anchors yet)
 */
export async function computeLayout(documentData, hb, font) {
  const columns = documentData.columns || 1;
  const gap = documentData.columnGap || 20;
  const columnWidth = (documentData.frameWidth - (columns - 1) * gap) / columns;
  
  let glyphs = [];
  let x = 0;
  let y = 0;
  let col = 0;
  
  for (const para of documentData.paragraphs) {
    const defaultFontSize = para.textRuns[0]?.style?.fontSize || 24;
    
    for (const run of para.textRuns) {
      const fontSize = run.style?.fontSize || defaultFontSize;
      const shaped = await shapeText(run.text, hb, font, fontSize, createFeaturePreset.rich);
      
      console.log('Shaped text:', run.text, shaped);
      
      for (const g of shaped) {
        // Check if we need to wrap to next line
        if (x + g.advance > columnWidth) {
          x = 0;
          y += para.paragraphStyle?.lineHeight || fontSize * 1.2;
        }
        
        // Check for column overflow
        if (y > documentData.frameHeight) {
          col++;
          x = 0;
          y = 0;
        }
        
        // Calculate final glyph position
        const glyphX = x + col * (columnWidth + gap) + (g.dx || 0);
        const glyphY = y + (g.dy || 0);
        
        glyphs.push({
          glyphId: g.glyphId,
          cluster: g.cluster,
          advance: g.advance,
          x: glyphX,
          y: glyphY,
          char: run.text[g.cluster] || "",
          fontSize: fontSize,
        });
        
        // Advance x position for next glyph
        x += g.advance;
      }
    }
    
    // Move to next line after paragraph
    y += para.paragraphStyle?.lineHeight ?? defaultFontSize * 1.2;
    x = 0;
  }
  
  return { glyphs };
}