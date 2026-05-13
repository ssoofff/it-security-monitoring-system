import { Routes, Route } from 'react-router-dom'
import Header from './components/Header'
import MainPage from './components/MainPage'
import HistoryPage from './components/HistoryPage'

export default function App() {
  return (
    <div className="page-wrapper">
      <Header />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<MainPage />} />
          <Route path="/history" element={<HistoryPage />} />
        </Routes>
      </main>
    </div>
  )
}

