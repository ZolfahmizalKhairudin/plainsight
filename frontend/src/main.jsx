import './services/readingPreferences'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import MobileWelcome from './components/MobileWelcome'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MobileWelcome><App /></MobileWelcome>
  </React.StrictMode>
)
