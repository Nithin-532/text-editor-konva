import { Path, Group } from "react-konva";

/**
 * Render layout result as Konva components with SVG paths
 */
export function renderKonva(layoutResult, options = {}) {
  const { 
    showDebugInfo = false,
    highlightGlyphs = false 
  } = options;

  return layoutResult.glyphs.map((glyph, i) => {
    if (!glyph.pathData || glyph.pathData.trim() === '') {
      return null;
    }

    const style = glyph.style || {};
    
    // Determine fill color based on style
    let fill = '#000000';
    if (style.bold) fill = '#000000';
    if (style.italic) fill = '#333333';
    
    // Create the main path
    const pathProps = {
      key: `glyph-${i}`,
      data: glyph.pathData,
      x: glyph.x,
      y: glyph.y,
      fill: fill,
      stroke: highlightGlyphs ? '#ff0000' : undefined,
      strokeWidth: highlightGlyphs ? 0.5 : 0,
    };

    // Add underline if specified
    if (style.underline) {
      return (
        <Group key={`glyph-group-${i}`}>
          <Path {...pathProps} />
          <Path
            data={`M ${glyph.x} ${glyph.y + glyph.fontSize * 0.1} L ${glyph.x + glyph.advance} ${glyph.y + glyph.fontSize * 0.1}`}
            stroke="#000000"
            strokeWidth={1}
          />
        </Group>
      );
    }

    return <Path {...pathProps} />;
  }).filter(Boolean);
}

/**
 * Create debug visualization for layout
 */
export function createDebugVisualization(layoutResult, frameWidth, frameHeight) {
  const debugElements = [];
  
  // Add baseline guides
  const uniqueYPositions = [...new Set(layoutResult.glyphs.map(g => g.y))];
  uniqueYPositions.forEach((y, i) => {
    debugElements.push(
      <Path
        key={`baseline-${i}`}
        data={`M 0 ${y} L ${frameWidth} ${y}`}
        stroke="#ff0000"
        strokeWidth={0.5}
        opacity={0.3}
        dash={[2, 2]}
      />
    );
  });

  // Add column guides
  if (layoutResult.columns > 1) {
    const columnWidth = layoutResult.columnWidth;
    const gap = (frameWidth - layoutResult.columns * columnWidth) / (layoutResult.columns - 1);
    
    for (let i = 0; i <= layoutResult.columns; i++) {
      const x = i * (columnWidth + gap);
      debugElements.push(
        <Path
          key={`column-guide-${i}`}
          data={`M ${x} 0 L ${x} ${frameHeight}`}
          stroke="#0000ff"
          strokeWidth={0.5}
          opacity={0.3}
          dash={[5, 5]}
        />
      );
    }
  }

  return debugElements;
}
