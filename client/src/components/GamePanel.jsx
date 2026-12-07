import { useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { X, Wifi, WifiOff, Trophy, Bot, ArrowLeft, ArrowRight, RotateCw, ArrowDown, ChevronsDown } from 'lucide-react'
import Avatar from './Avatar.jsx'
import './game.css'

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined
const COLORS = { I:'#4dd9e8', O:'#f5d35e', T:'#b18cff', S:'#68d69b', Z:'#f27786', J:'#6f9fff', L:'#f3a45d', garbage:'#657080' }

function Board({ player }) {
  const cells = useMemo(() => {
    const board = (player?.board || Array.from({length:20},()=>Array(10).fill(null))).map(row => [...row])
    if (player?.current) for (const [cx,cy] of player.current.cells) {
      const x=player.current.x+cx, y=player.current.y+cy
      if (y>=0 && y<20 && x>=0 && x<10) board[y][x]=player.current.type
    }
    return board
  }, [player])
  return <div className="tetris-board">{cells.flatMap((row,y)=>row.map((cell,x)=><span key={`${y}-${x}`} className={`tetris-cell ${cell?'filled':''}`} style={cell?{background:COLORS[cell]||'#aaa'}:{}}/>))}</div>
}

export default function GamePanel({ room, user, onClose }) {
  const [state,setState]=useState(null)
  const [connection,setConnection]=useState('Подключение...')
  const [error,setError]=useState('')
  const socketRef=useRef(null)
  const roomId=room.id||room._id
  const meId=String(user.id)
  const me=state?.players?.find(p=>String(p.id)===meId)
  const opponent=state?.players?.find(p=>String(p.id)!==meId)

  useEffect(()=>{
    const token=localStorage.getItem('token')
    const socket=io(SOCKET_URL,{auth:{token},transports:['websocket','polling'],reconnection:true})
    socketRef.current=socket
    socket.on('connect',()=>{setConnection('В сети');setError('');socket.emit('game:join',{roomId},result=>{if(!result?.ok){setError(result?.error||'Не удалось войти в матч');return}setState(result.state)})})
    socket.on('connect_error',()=>{setConnection('Нет соединения');setError('Не удалось подключиться к игровому серверу. Проверьте авторизацию и сервер.')})
    socket.on('disconnect',()=>setConnection('Переподключение...'))
    socket.on('game:state',setState)
    socket.on('game:over',payload=>setState(payload.result))
    return ()=>{socket.emit('game:leave');socket.disconnect()}
  },[roomId])

  const send=(action)=>socketRef.current?.emit('game:input',{action})
  useEffect(()=>{
    const keydown=e=>{
      const map={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'rotate',ArrowDown:'softDrop',' ':'hardDrop'}
      const action=map[e.key]
      if(action){e.preventDefault();send(action)}
    }
    window.addEventListener('keydown',keydown)
    return ()=>window.removeEventListener('keydown',keydown)
  },[])

  const time=state?.remainingMs!=null?`${Math.floor(state.remainingMs/60000)}:${String(Math.floor(state.remainingMs/1000)%60).padStart(2,'0')}`:'3:00'
  return <div className="game-backdrop"><section className="game-panel">
    <header className="game-header"><div><span className="eyebrow">TETRIS COMPETITIVE</span><h2>{room.roomName||room.name||'Игровая комната'}</h2></div><div className={`game-connection ${connection==='В сети'?'online':''}`}>{connection==='В сети'?<Wifi size={14}/>:<WifiOff size={14}/>} {connection}</div><button className="icon-button" onClick={onClose} aria-label="Закрыть игру"><X size={20}/></button></header>
    {error&&<div className="game-error">{error}</div>}
    <div className="game-status">{state?.status==='waiting'?'Ожидаем соперника. Если никто не подключится, через 10 секунд появится бот.':state?.status==='playing'?`МАТЧ ИДЁТ · ${time}`:state?.status==='finished'?(state.message||'Матч завершён'):'Подключаем игровую сессию...'}</div>
    <div className="versus-layout">
      <div className="player-game"><div className="player-game-head"><Avatar nickname={me?.nickname||user.nickname||user.username} size={34}/><div><strong>{me?.nickname||user.nickname||user.username}</strong><small>ТЫ · {me?.alive===false?'ВЫБЫЛ':'ИГРОК'}</small></div><b>{me?.score||0}</b></div><Board player={me}/><div className="game-stats"><span>ЛИНИИ <b>{me?.lines||0}</b></span><span>УРОВЕНЬ <b>{me?.level||1}</b></span></div></div>
      <div className="versus-mark">VS</div>
      <div className="player-game"><div className="player-game-head"><Avatar nickname={opponent?.nickname||'Ожидание'} size={34}/><div><strong>{opponent?.nickname||'Соперник'}</strong><small>{opponent?.isBot?<><Bot size={11}/> БОТ</>:'СОПЕРНИК'}</small></div><b>{opponent?.score||0}</b></div><Board player={opponent}/><div className="game-stats"><span>ЛИНИИ <b>{opponent?.lines||0}</b></span><span>УРОВЕНЬ <b>{opponent?.level||1}</b></span></div></div>
    </div>
    {state?.status==='finished'&&<div className="game-result"><Trophy size={18}/>{state.message||'Матч завершён'}</div>}
    <div className="game-controls"><span>УПРАВЛЕНИЕ</span><div><kbd>←</kbd><kbd>→</kbd> Движение <kbd>↑</kbd> Поворот <kbd>↓</kbd> Ускорить <kbd>ПРОБЕЛ</kbd> Сбросить</div><div className="touch-controls"><button onClick={()=>send('left')}><ArrowLeft/></button><button onClick={()=>send('rotate')}><RotateCw/></button><button onClick={()=>send('right')}><ArrowRight/></button><button onClick={()=>send('softDrop')}><ArrowDown/></button><button onClick={()=>send('hardDrop')}><ChevronsDown/></button></div></div>
  </section></div>
}
