import { useEffect, useMemo, useState, useCallback } from 'react'
import { Activity, Plus, Search, Layers3, Users, Gamepad2, Zap, AlertTriangle } from 'lucide-react'
import RoomCard from './components/RoomCard.jsx'
import RoomForm from './components/RoomForm.jsx'
import AuthModal from './components/AuthModal.jsx'
import ChatPanel from './components/ChatPanel.jsx'
import GamePanel from './components/GamePanel.jsx'
import Avatar from './components/Avatar.jsx'
import { fetchRooms, createRoom, updateRoom, deleteRoom as apiDeleteRoom, getMe } from './api.js'
import { useDebounce } from './hooks/useDebounce'

export default function App() {
  const [rooms, setRooms] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('newest')
  const [editingRoom, setEditingRoom] = useState(null)
  const [isCreating, setIsCreating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastSaved, setLastSaved] = useState('')
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('user')) } catch { return null } })
  const [showAuth, setShowAuth] = useState(false)
  const [activeChatRoom, setActiveChatRoom] = useState(null)
  const [activeGameRoom, setActiveGameRoom] = useState(null)

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) getMe().then(res => { setUser(res.data.user); localStorage.setItem('user', JSON.stringify(res.data.user)) }).catch(() => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null) })
    else setUser(null)
  }, [])

  const handleAuthenticated = (data) => { localStorage.setItem('token', data.token); localStorage.setItem('user', JSON.stringify(data.user)); setUser(data.user); loadRooms() }
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); setEditingRoom(null); setIsCreating(false) }

  // Задержка на ввод в строке поиска (400 мс)
  const debouncedSearch = useDebounce(search, 400)

  // 1. Загрузка комнат с сервера (Axios) с поддержкой поиска
  const loadRooms = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchRooms({ search: debouncedSearch })
      
      // В Axios тело ответа лежит в res.data.
      // Наш бэкенд возвращает: { success: true, data: [...], pagination: {...} }
      const rawData = res.data
      const roomsArray = Array.isArray(rawData)
        ? rawData
        : Array.isArray(rawData?.data)
          ? rawData.data
          : rawData?.rooms || []

      setRooms(roomsArray)
    } catch (err) {
      console.error('Ошибка загрузки комнат:', err)
      setError(err.response?.data?.error || err.message || 'Ошибка соединения с сервером')
      setRooms([])
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch])

  // Перезагрузка при первой загрузке или при вводе в поиск (через debounce)
  useEffect(() => {
    loadRooms()
  }, [loadRooms])

  // Заголовок вкладки
  useEffect(() => {
    document.title = `TETRIS / ${rooms.length} комнат`
  }, [rooms.length])

  // Отметка статуса
  useEffect(() => {
    const timer = setTimeout(() => {
      setLastSaved(new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    }, 500)
    return () => clearTimeout(timer)
  }, [rooms])

  // Клиентская сортировка и фильтрация по статусу
  const visibleRooms = useMemo(() => {
    return rooms
      .filter((room) => filter === 'all' || room.status === filter)
      .sort((a, b) => {
        if (sort === 'name') return (a.name || '').localeCompare(b.name || '', 'ru')
        if (sort === 'players') return (b.currentPlayers || 0) - (a.currentPlayers || 0)
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      })
  }, [rooms, filter, sort])

  const stats = useMemo(() => ({
    total: rooms.length,
    active: rooms.filter((r) => r.status === 'active' || r.status === 'playing').length,
    players: rooms.reduce((sum, room) => sum + Number(room.currentPlayers || 0), 0),
  }), [rooms])

  // 2. Оптимистичное создание и редактирование (POST / PUT)
  const saveRoom = async (data) => {
    if (!user) { setShowAuth(true); return }
    const previousRooms = [...rooms]

    if (data.id) {
      // --- РЕДАКТИРОВАНИЕ (PUT) ---
      // 1. Оптимистично обновляем UI
      setRooms((prev) => prev.map((r) => (r.id === data.id ? { ...r, ...data } : r)))
      setEditingRoom(null)

      try {
        const res = await updateRoom(data.id, data)
        const updated = res.data?.data || res.data
        // 2. Синхронизируем с ответом сервера
        setRooms((prev) => prev.map((r) => (r.id === data.id ? (updated || data) : r)))
      } catch (err) {
        // 3. Откат при ошибке
        setRooms(previousRooms)
        alert('Не удалось сохранить изменения: ' + (err.response?.data?.error || err.message))
      }
    } else {
      // --- ДОБАВЛЕНИЕ (POST) ---
      const tempId = `temp-${Date.now()}`
      const optimisticRoom = {
        ...data,
        id: tempId,
        createdAt: new Date().toISOString(),
        currentPlayers: data.currentPlayers || 0,
        status: data.status || 'waiting'
      }

      // 1. Оптимистично добавляем карточку
      setRooms((prev) => [optimisticRoom, ...prev])
      setIsCreating(false)

      try {
        const res = await createRoom(data)
        const created = res.data?.data || res.data
        // 2. Подменяем временный ID реальным ID из PostgreSQL Neon
        setRooms((prev) => prev.map((r) => (r.id === tempId ? created : r)))
      } catch (err) {
        // 3. Откат при ошибке
        setRooms(previousRooms)
        alert('Не удалось создать комнату: ' + (err.response?.data?.error || err.message))
      }
    }
  }

  // 3. Оптимистичное удаление (DELETE)
  const deleteRoom = async (id) => {
    const roomToDelete = rooms.find((r) => r.id === id)
    if (!roomToDelete) return

    if (!window.confirm(`Удалить комнату «${roomToDelete.name}»?`)) return

    // 1. Запоминаем текущее состояние
    const previousRooms = [...rooms]

    // 2. Мгновенно убираем из списка
    setRooms((prev) => prev.filter((r) => r.id !== id))

    try {
      // 3. Отправляем запрос на сервер
      await apiDeleteRoom(id)
    } catch (err) {
      // 4. Откат: возвращаем комнату обратно
      setRooms(previousRooms)
      alert('Ошибка при удалении с сервера: ' + (err.response?.data?.error || err.message))
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark"><Layers3 size={20} /></span><span>TETRIS<span className="brand-muted">.ROOMS</span></span></a>
        <div className="topbar-right"><span className="live-dot" /> СЕТЕВОЙ РЕЖИМ <span className="version">CLIENT v1.1</span>{user ? <><span className="user-chip"><Avatar nickname={user.username || user.nickname} size={25}/>{user.username || user.nickname}</span><button className="button button-ghost auth-top-button" onClick={logout}>Выйти</button></> : <button className="button button-primary auth-top-button" onClick={() => setShowAuth(true)}>Войти</button>}</div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><Activity size={14} /> ЦЕНТР УПРАВЛЕНИЯ ИГРОЙ</span>
          <h1>Игровые <span>комнаты.</span></h1>
          <p>Создавайте игровые пространства, управляйте участниками и следите за активностью матчей.</p>
          <button className="button button-primary create-main" onClick={() => user ? setIsCreating(true) : setShowAuth(true)}><Plus size={18} /> Создать комнату</button>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="pixel-grid"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
          <div className="hero-cube">T</div>
          <span className="art-label">READY PLAYER ONE</span>
        </div>
      </section>

      <section className="stats-grid">
        <div className="stat-card"><span className="stat-icon purple"><Layers3 size={18} /></span><div><small>ВСЕГО КОМНАТ</small><strong>{stats.total}</strong></div><span className="stat-note">из базы данных</span></div>
        <div className="stat-card"><span className="stat-icon green"><Zap size={18} /></span><div><small>АКТИВНЫЕ МАТЧИ</small><strong>{stats.active}</strong></div><span className="stat-note">сейчас</span></div>
        <div className="stat-card"><span className="stat-icon blue"><Users size={18} /></span><div><small>ИГРОКИ В КОМНАТАХ</small><strong>{stats.players}</strong></div><span className="stat-note">участников</span></div>
      </section>

      <section className="rooms-section">
        <div className="section-heading">
          <div><span className="eyebrow">ОБЗОР СЕССИЙ</span><h2>Список комнат <span className="count">{rooms.length}</span></h2></div>
          <div className="save-state"><span className="save-dot" /> Статус сервера {lastSaved ? `· ${lastSaved}` : 'подключен'}</div>
        </div>

        {/* Сообщение об ошибке */}
        {error && (
          <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', borderRadius: 8, padding: '12px 16px', marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#f87171' }}>
              <AlertTriangle size={20} />
              <span>{error}</span>
            </div>
            <button className="button button-ghost" onClick={loadRooms} style={{ padding: '4px 10px' }}>Повторить</button>
          </div>
        )}

        <div className="toolbar">
          <div className="search-box">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по названию или описанию (Debounce)..."
            />
          </div>
          <select className="toolbar-select" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Фильтр по статусу">
            <option value="all">Все статусы</option><option value="waiting">Ожидание</option><option value="active">Идёт игра</option><option value="full">Заполнена</option>
          </select>
          <select className="toolbar-select sort-select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Сортировка">
            <option value="newest">Сначала новые</option><option value="name">По названию</option><option value="players">По числу игроков</option>
          </select>
        </div>

        {loading ? (
          <div className="loading"><span className="spinner" /> Загружаем комнаты из базы данных...</div>
        ) : visibleRooms.length ? (
          <div className="rooms-grid">
            {visibleRooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                onEdit={setEditingRoom}
                onDelete={deleteRoom}
                currentUser={user}
                onOpenChat={(room) => user ? setActiveChatRoom(room) : setShowAuth(true)}
                onOpenGame={(room) => user ? setActiveGameRoom(room) : setShowAuth(true)}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <Gamepad2 size={30} />
            <h3>Комнаты не найдены</h3>
            <p>В базе данных пока нет комнат или они не подходят под фильтры.</p>
            <button className="button button-ghost" onClick={() => { setSearch(''); setFilter('all'); }}>Сбросить фильтры</button>
          </div>
        )}
      </section>

      <footer>
        <span>© 2026 TETRIS.ROOMS</span>
        <span>ПОДКЛЮЧЕНО К NEON POSTGRESQL</span>
        <span>АККАУНТЫ: POSTGRESQL · КОМНАТЫ: MONGODB</span>
      </footer>

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} onAuthenticated={handleAuthenticated} />}

      {activeChatRoom && user && <ChatPanel room={activeChatRoom} user={user} onClose={() => setActiveChatRoom(null)} />}
      {activeGameRoom && user && <GamePanel room={activeGameRoom} user={user} onClose={() => setActiveGameRoom(null)} />}

      {(isCreating || editingRoom) && (
        <RoomForm
          room={editingRoom ? { ...editingRoom, name: editingRoom.roomName || editingRoom.name } : null}
          onSave={saveRoom}
          onClose={() => { setIsCreating(false); setEditingRoom(null); }}
        />
      )}
    </main>
  )
}