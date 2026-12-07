import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

const emptyForm = {
  name: '',
  maxPlayers: 4,
  currentPlayers: 1,
  mode: 'classic',
  status: 'waiting',
  description: '',
}

export default function RoomForm({ room, onSave, onClose }) {
  const [form, setForm] = useState(room ? { ...room } : emptyForm)

  useEffect(() => {
    setForm(room ? { ...room } : emptyForm)
  }, [room])

  const change = (event) => {
    const { name, value } = event.target
    setForm((previous) => ({
      ...previous,
      [name]: ['maxPlayers', 'currentPlayers'].includes(name) ? Number(value) : value,
    }))
  }

  const submit = (event) => {
    event.preventDefault()
    if (!form.name.trim()) return
    onSave({
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      currentPlayers: Math.min(form.currentPlayers, form.maxPlayers),
    })
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal">
        <div className="modal-head">
          <div>
            <span className="eyebrow">{room ? 'ИЗМЕНЕНИЕ ПАРАМЕТРОВ' : 'НОВАЯ ИГРОВАЯ СЕССИЯ'}</span>
            <h2>{room ? 'Редактировать комнату' : 'Создать комнату'}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Закрыть"><X size={19} /></button>
        </div>
        <form onSubmit={submit} className="room-form">
          <label>Название комнаты
            <input autoFocus name="name" value={form.name} onChange={change} maxLength="40" placeholder="Например, Вечерний тетрис" required />
          </label>
          <div className="form-grid">
            <label>Лимит игроков
              <select name="maxPlayers" value={form.maxPlayers} onChange={change}>
                {[2, 3, 4, 6, 8].map((n) => <option key={n} value={n}>{n} игрока</option>)}
              </select>
            </label>
            <label>Сейчас в комнате
              <input type="number" name="currentPlayers" min="1" max={form.maxPlayers} value={form.currentPlayers} onChange={change} />
            </label>
          </div>
          <div className="form-grid">
            <label>Режим
              <select name="mode" value={form.mode} onChange={change}>
                <option value="classic">Классический</option>
                <option value="competitive">Соревновательный</option>
                <option value="duel">Дуэль</option>
              </select>
            </label>
            <label>Статус
              <select name="status" value={form.status} onChange={change}>
                <option value="waiting">Ожидание</option>
                <option value="active">Идёт игра</option>
                <option value="full">Заполнена</option>
              </select>
            </label>
          </div>
          <label>Описание
            <textarea name="description" value={form.description} onChange={change} rows="3" maxLength="160" placeholder="Кратко расскажите о комнате..." />
          </label>
          <div className="modal-actions">
            <button type="button" className="button button-ghost" onClick={onClose}>Отмена</button>
            <button type="submit" className="button button-primary">{room ? 'Сохранить изменения' : 'Создать комнату'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}
