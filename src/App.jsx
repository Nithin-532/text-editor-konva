import './App.css'
import TextFrame from './components/TextFrame'
import sampleDoc from './content/sample.json'
import { useState } from 'react'

function App() {
  const [showDebug, setShowDebug] = useState(false);
  const [frameSize, setFrameSize] = useState({ width: 800, height: 600 });

  return (
    <div style={{ padding: '20px', fontFamily: 'MinionPro' }}>
      <div style={{ marginTop: '20px', marginBottom: '20px' }}>
        <h2>Controls:</h2>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
          <label>
            <input
              type="checkbox"
              checked={showDebug}
              onChange={(e) => setShowDebug(e.target.checked)}
            />
            {' '}Show debug guides
          </label>
          
          <label>
            Width: 
            <input
              type="range"
              min="400"
              max="1200"
              value={frameSize.width}
              onChange={(e) => setFrameSize(prev => ({ ...prev, width: parseInt(e.target.value) }))}
              style={{ marginLeft: '10px' }}
            />
            {frameSize.width}px
          </label>
          
          <label>
            Height: 
            <input
              type="range"
              min="300"
              max="800"
              value={frameSize.height}
              onChange={(e) => setFrameSize(prev => ({ ...prev, height: parseInt(e.target.value) }))}
              style={{ marginLeft: '10px' }}
            />
            {frameSize.height}px
          </label>
        </div>
      </div>

      <div style={{ marginTop: '30px' }}>
        <h2>Rendered Document:</h2>
        <TextFrame 
          width={frameSize.width} 
          height={frameSize.height} 
          documentData={sampleDoc} 
          showDebug={showDebug}
        />
      </div>
      
      <div style={{ marginTop: '20px', fontSize: '12px', color: '#666' }}>
        <p><strong>Technical Details:</strong></p>
        <ul>
          <li>HarfBuzz handles text shaping and provides glyph IDs with precise positioning</li>
          <li>OpenType.js converts glyph IDs to SVG paths for pixel-perfect rendering</li>
          <li>Layout engine handles line breaking, paragraph spacing, and column flow</li>
          <li>Each glyph is rendered as a Konva Path component with exact positioning</li>
        </ul>
      </div>
    </div>
  )
}

export default App
