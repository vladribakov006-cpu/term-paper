import { useState } from 'react'
import { X, UserRound } from 'lucide-react'
import { login, register } from '../api'

export default function AuthModal({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ nickname: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const change = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }))
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('')
    try {
      const response = mode === 'register' ? await register(form) : await login({ email: form.email, password: form.password })
      onAuthenticated(response.data); onClose()
    } catch (err) { setError(err.response?.data?.error || 'Не удалось выполнить запрос') }
    finally { setBusy(false) }
  }
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <section className="modal auth-modal">
      <div className="modal-head"><div><span className="eyebrow"><UserRound size={14}/> АККАУНТ ИГРОКА</span><h2>{mode === 'login' ? 'С возвращением' : 'Создать аккаунт'}</h2></div><button className="icon-button" onClick={onClose} aria-label="Закрыть"><X size={19}/></button></div>
      <form className="room-form" onSubmit={submit}>
        {mode === 'register' && <label>Никнейм<input name="nickname" value={form.nickname} onChange={change} minLength="3" maxLength="24" placeholder="Например, 3unk" required /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" value={form.email} onChange={change} placeholder="you@example.com" required /></label>
        <label>Пароль<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={change} minLength="8" placeholder="Минимум 8 символов" required /></label>
        {error && <p className="auth-error">{error}</p>}
        <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Подождите...' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}</button>
      </form>
      <p className="auth-switch">{mode === 'login' ? 'Ещё нет аккаунта?' : 'Уже есть аккаунт?'} <button type="button" onClick={() => {setMode(mode === 'login' ? 'register' : 'login');setError('')}}>{mode === 'login' ? 'Регистрация' : 'Войти'}</button></p>
    </section>
  </div>
}
