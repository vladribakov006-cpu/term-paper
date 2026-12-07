import { Edit2, Trash2, Users, Gamepad2, MessageCircle, Swords } from 'lucide-react'
import Avatar from './Avatar.jsx'

const statusLabels = {
  waiting: ['Ожидание', 'status-waiting'],
  active: ['Идёт игра', 'status-active'],
  full: ['Заполнена', 'status-full'],
}
const modeLabels = {
  classic: 'Классический режим',
  competitive: 'Соревновательный',
  duel: 'Дуэль',
}

export default function RoomCard({ room, onEdit, onDelete, currentUser, onOpenChat, onOpenGame }) {
  const [status, statusClass] = statusLabels[room.status] || statusLabels.waiting
  const isOwner = currentUser && Number(room.ownerId) === Number(currentUser.id)
  return (
    <article className="room-card">
      <div className="room-card-top">
        <span className={`status ${statusClass}`}><i />{status}</span>
        <div className="card-actions">
          {isOwner && <><button className="icon-button" onClick={() => onEdit(room)} title="Редактировать"><Edit2 size={16} /></button>
          <button className="icon-button danger-hover" onClick={() => onDelete(room.id)} title="Удалить"><Trash2 size={16} /></button></>}
        </div>
      </div>
      <div className="room-icon"><Gamepad2 size={23} /></div>
      <h3>{room.name}</h3>
      <p className="room-owner"><Avatar nickname={room.ownerNickname || '?'} size={22}/> Создатель: <strong>{room.ownerNickname || 'неизвестен'}</strong></p>
      <p className="room-description">{room.description || 'Описание не добавлено.'}</p>
      <div className="room-meta">
        <span><Users size={15} /> {room.currentPlayers}/{room.maxPlayers} игроков</span>
        <span>{modeLabels[room.mode] || room.mode}</span>
      </div>
      <div className="capacity"><span style={{ width: `${Math.min(100, (room.currentPlayers / room.maxPlayers) * 100)}%` }} /></div>
      <div className="room-card-buttons"><button className="room-play-button" onClick={() => onOpenGame(room)}><Swords size={15}/> Играть 1 на 1</button><button className="room-chat-button" onClick={() => onOpenChat(room)}><MessageCircle size={15} /> Чат</button></div>
    </article>
  )
}
