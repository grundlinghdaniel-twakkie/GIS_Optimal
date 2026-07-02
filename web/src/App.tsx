import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from '/vite.svg'
import './App.css'
import ContactPage from './pages/ContactPage'

function App() {
  const [count, setCount] = useState(0)
  const [showContact, setShowContact] = useState(false)

  if (showContact) {
    return (
      <>
        <div style={{ padding: '20px' }}>
          <button onClick={() => setShowContact(false)}>← Back</button>
        </div>
        <ContactPage />
      </>
    )
  }

  return (
    <>
      <div>
        <a href="https://vite.dev" target="_blank">
          <img src={viteLogo} className="logo" alt="Vite logo" />
        </a>
        <a href="https://react.dev" target="_blank">
          <img src={reactLogo} className="logo react" alt="React logo" />
        </a>
      </div>
      <h1>Vite + React</h1>
      <div className="card">
        <button onClick={() => setCount((count) => count + 1)}>
          count is {count}
        </button>
        <p>
          Edit <code>src/App.tsx</code> and save to test HMR
        </p>
      </div>
      <button onClick={() => setShowContact(true)} style={{ marginTop: '20px' }}>
        Contact Us
      </button>
      <p className="read-the-docs">
        Click on the Vite and React logos to learn more
      </p>
    </>
  )
}

export default App
