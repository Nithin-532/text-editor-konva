import './App.css'
import TextFrame from './components/TextFrame'
import sampleDoc from './content/sample.json'

function App() {
  return (
    <div>
      <h1>HarfBuzz Demo</h1>
      <p>Check the console for shaped glyphs.</p>
      <TextFrame width={800} height={600} documentData={sampleDoc} />
    </div>
  )
}

export default App
