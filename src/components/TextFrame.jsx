import React, { useEffect, useState } from "react";
import { Stage, Layer, Path, Rect, Line } from "react-konva";
import { computeLayout } from "../engine/layout";
import { initHarfBuzz, loadFont } from "../engine/shaping";

export default function TextFrame({ width, height, documentData, showDebug = false }) {
  const [nodes, setNodes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [layoutInfo, setLayoutInfo] = useState(null);

  useEffect(() => {
    async function layoutAndRender() {
      try {
        setIsLoading(true);
        setError(null);
        
		console.log("Initializing HarfBuzz...");
		const hb = await initHarfBuzz();
        console.log("Loading font...");
        const fontInfo = await loadFont("/fonts/MinionPro.otf");
        console.log("Font loaded:", fontInfo.otFont.names.fontFamily);

        console.log("Computing layout...");
        const layoutResult = await computeLayout(
          { ...documentData, frameWidth: width, frameHeight: height },
          fontInfo,
		  hb
        );

        console.log("Layout result:", layoutResult);
        setLayoutInfo(layoutResult);

        // Create rendering nodes
        const renderNodes = [];
        
        // Add background
        renderNodes.push(
          <Rect
            key="background"
            x={0}
            y={0}
            width={width}
            height={height}
            fill="white"
            stroke="#e0e0e0"
            strokeWidth={1}
          />
        );
        
        // Add debug guides if enabled
        if (showDebug) {
          renderNodes.push(...createDebugGuides(layoutResult, width, height, documentData));
        }

        // Render glyphs
        const glyphNodes = layoutResult.glyphs
          .filter(glyph => glyph.pathData && glyph.pathData.trim() !== '')
          .map((glyph, i) => {
            const style = glyph.style || {};
            
            // Determine fill color
            let fill = '#000000';
            if (style.bold) fill = '#000000';
            if (style.italic) fill = '#222222';
            
            return (
              <Path
                key={`glyph-${i}`}
                data={glyph.pathData}
                x={glyph.x}
                y={glyph.y}
                fill={fill}
                // Add underline if needed
                stroke={style.underline ? '#000000' : undefined}
                strokeWidth={style.underline ? 0.5 : 0}
              />
            );
          });

        renderNodes.push(...glyphNodes);
        setNodes(renderNodes);
        setIsLoading(false);
        
      } catch (err) {
        console.error("Error in layout and render:", err);
        setError(err.message);
        setIsLoading(false);
      }
    }

    layoutAndRender();
  }, [width, height, documentData, showDebug]);

  if (isLoading) {
    return (
      <div style={{ 
        width, 
        height, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        border: '1px solid #ccc',
        backgroundColor: '#f9f9f9'
      }}>
        <div style={{ textAlign: 'center' }}>
          <p>Loading HarfBuzz and OpenType.js...</p>
          <p style={{ fontSize: '12px', color: '#666' }}>Shaping text and generating SVG paths</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ 
        width, 
        height, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        border: '1px solid #f00',
        backgroundColor: '#ffe6e6'
      }}>
        <div style={{ textAlign: 'center', color: 'red' }}>
          <p><strong>Error:</strong> {error}</p>
          <p style={{ fontSize: '12px' }}>Check console for details</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ border: '1px solid #ccc', display: 'inline-block' }}>
      <Stage width={width} height={height}>
        <Layer>{nodes}</Layer>
      </Stage>
      
      {/* Layout info */}
      {layoutInfo && (
        <div style={{ 
          marginTop: '10px', 
          fontSize: '12px', 
          color: '#666',
          fontFamily: 'monospace'
        }}>
          <div>Glyphs: {layoutInfo.glyphs.length}</div>
          <div>Columns: {layoutInfo.columns}</div>
          <div>Height: {Math.round(layoutInfo.totalHeight)}px</div>
        </div>
      )}
    </div>
  );
}

/**
 * Create debug visualization guides
 */
function createDebugGuides(layoutResult, width, height, documentData) {
  const guides = [];
  const margins = documentData.margins || { top: 20, right: 20, bottom: 20, left: 20 };
  const columnGap = documentData.columnGap || 20;
  
  // Column guides
  if (layoutResult.columns > 1) {
    const availableWidth = width - margins.left - margins.right;
    const columnWidth = (availableWidth - (layoutResult.columns - 1) * columnGap) / layoutResult.columns;
    
    for (let i = 0; i < layoutResult.columns; i++) {
      const x = margins.left + i * (columnWidth + columnGap);
      
      // Column boundaries
      guides.push(
        <Line
          key={`column-left-${i}`}
          points={[x, margins.top, x, height - margins.bottom]}
          stroke="#0066cc"
          strokeWidth={0.5}
          dash={[5, 5]}
          opacity={0.5}
        />
      );
      
      guides.push(
        <Line
          key={`column-right-${i}`}
          points={[x + columnWidth, margins.top, x + columnWidth, height - margins.bottom]}
          stroke="#0066cc"
          strokeWidth={0.5}
          dash={[5, 5]}
          opacity={0.5}
        />
      );
    }
  }
  
  // Margin guides
  guides.push(
    <Rect
      key="margins"
      x={margins.left}
      y={margins.top}
      width={width - margins.left - margins.right}
      height={height - margins.top - margins.bottom}
      stroke="#ff6600"
      strokeWidth={0.5}
      dash={[3, 3]}
      fill="transparent"
      opacity={0.3}
    />
  );
  
  // Baseline guides (sample every few lines)
  const uniqueBaselines = [...new Set(layoutResult.glyphs.map(g => Math.round(g.y)))];
  uniqueBaselines.slice(0, 10).forEach((y, i) => {
    guides.push(
      <Line
        key={`baseline-${i}`}
        points={[margins.left, y, width - margins.right, y]}
        stroke="#ff0000"
        strokeWidth={0.25}
        dash={[2, 8]}
        opacity={0.3}
      />
    );
  });
  
  return guides;
}
