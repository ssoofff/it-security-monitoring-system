import { Link, useNavigate } from 'react-router-dom'

export default function Header() {
  const navigate = useNavigate()
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link to="/" className="site-header__title" style={{ textDecoration: 'none' }}>
           Мониторинг ИТ-систем
        </Link>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/history')}>
           Журнал проверок
        </button>
      </div>
    </header>
  )
}

