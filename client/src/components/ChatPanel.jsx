import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { MessageCircle, Send, X, Wifi, WifiOff } from 'lucide-react'

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined

export default function ChatPanel({ room, user, onClose }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [status, setStatus] = useState('Подключение...')
  const [error, setError] = useState('')
  const [typingUsers, setTypingUsers] = useState([])
  const socketRef = useRef(null)
  const listRef = useRef(null)
  const typingTimer = useRef(null)
  const roomId = room.id || room._id

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      setStatus('Требуется авторизация')
      setError('Войдите в аккаунт, чтобы пользоваться чатом.')
      return undefined
    }

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 8,
      reconnectionDelay: 1000
    })
    socketRef.current = socket

    socket.on('connect', () => {
      setStatus('В сети')
      setError('')
      socket.emit('chat:join', { roomId }, (result) => {
        if (!result?.ok) setError(result?.error || 'Не удалось войти в чат')
      })
    })
    socket.on('connect_error', (err) => {
      setStatus('Нет соединения')
      setError(err.message === 'Требуется авторизация' ? 'Сессия недействительна. Войдите заново.' : 'Не удалось подключиться к серверу чата.')
    })
    socket.on('disconnect', () => setStatus('Переподключение...'))
    socket.on('chat:history', (history) => setMessages(history || []))
    socket.on('chat:message', (message) => setMessages((prev) => [...prev, message]))
    socket.on('room:user-joined', ({ nickname }) => {
      setMessages((prev) => [...prev, { id: `event-${Date.now()}-${Math.random()}`, system: true, text: `${nickname} присоединился к комнате` }])
    })
    socket.on('room:user-left', ({ nickname }) => {
      setMessages((prev) => [...prev, { id: `event-${Date.now()}-${Math.random()}`, system: true, text: `${nickname} покинул комнату` }])
    })
    socket.on('chat:typing', ({ nickname, isTyping }) => {
      setTypingUsers((prev) => isTyping
        ? (prev.includes(nickname) ? prev : [...prev, nickname])
        : prev.filter((name) => name !== nickname))
    })

    return () => {
      clearTimeout(typingTimer.current)
      socket.emit('chat:typing', { roomId, isTyping: false })
      socket.emit('chat:leave', { roomId })
      socket.disconnect()
      socketRef.current = null
    }
  }, [roomId])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages, typingUsers])

  const handleTyping = (value) => {
    setText(value)
    const socket = socketRef.current
    if (!socket?.connected) return
    socket.emit('chat:typing', { roomId, isTyping: Boolean(value.trim()) })
    clearTimeout(typingTimer.current)
    typingTimer.current = setTimeout(() => {
      socket.emit('chat:typing', { roomId, isTyping: false })
    }, 1200)
  }

  const sendMessage = (event) => {
    event.preventDefault()
    const value = text.trim()
    if (!value || !socketRef.current?.connected) return
    socketRef.current.emit('chat:send', { roomId, text: value }, (result) => {
      if (result?.ok) {
        setText('')
        socketRef.current?.emit('chat:typing', { roomId, isTyping: false })
        setError('')
      } else {
        setError(result?.error || 'Ошибка отправки сообщения')
      }
    })
  }

  return (
    <div className="chat-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <section className="chat-panel" role="dialog" aria-modal="true" aria-label="Чат игровой комнаты">
        <header className="chat-header">
          <div className="chat-heading-icon"><MessageCircle size={19} /></div>
          <div className="chat-heading-copy">
            <strong>Чат комнаты</strong>
            <span>{room.roomName || room.name}</span>
          </div>
          <span className={`chat-connection ${status === 'В сети' ? 'online' : ''}`}>
            {status === 'В сети' ? <Wifi size={13} /> : <WifiOff size={13} />}{status}
          </span>
          <button className="icon-button" onClick={onClose} aria-label="Закрыть чат"><X size={18} /></button>
        </header>

        <div className="chat-messages" ref={listRef}>
          {!messages.length && <div className="chat-empty"><MessageCircle size={27} /><strong>Пока тихо</strong><span>Начните общение с другими игроками</span></div>}
          {messages.map((message, index) => message.system ? (
            <div className="chat-system" key={message.id || index}>{message.text}</div>
          ) : (
            <article className={`chat-message ${Number(message.senderId) === Number(user?.id) ? 'own' : ''}`} key={message.id || message._id || index}>
              <div className="chat-message-meta"><strong>{message.senderNickname}</strong><time>{message.createdAt ? new Date(message.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''}</time></div>
              <p>{message.text}</p>
            </article>
          ))}
          {typingUsers.length > 0 && <div className="chat-typing">{typingUsers.join(', ')} {typingUsers.length === 1 ? 'печатает' : 'печатают'}...</div>}
        </div>

        {error && <div className="chat-error">{error}</div>}
        <form className="chat-compose" onSubmit={sendMessage}>
          <input value={text} onChange={(e) => handleTyping(e.target.value)} maxLength={500} placeholder="Напишите сообщение..." disabled={status !== 'В сети'} />
          <button className="button button-primary" type="submit" disabled={!text.trim() || status !== 'В сети'} aria-label="Отправить сообщение"><Send size={16} /></button>
        </form>
        <div className="chat-footer-note">Сообщения сохраняются в MongoDB · до 500 символов</div>
      </section>
    </div>
  )
}
