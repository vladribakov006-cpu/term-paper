import './avatar.css'

function colorFor(value = '') {
  let hash = 0
  for (const char of String(value)) hash = (hash * 31 + char.codePointAt(0)) >>> 0
  return `hsl(${hash % 360} 62% 48%)`
}

export default function Avatar({ nickname = '?', size = 34, className = '' }) {
  const first = Array.from(String(nickname).trim())[0]?.toLocaleUpperCase() || '?'
  return <span className={`player-avatar ${className}`} style={{ width: size, height: size, background: colorFor(nickname), fontSize: Math.max(12, size * 0.43) }} aria-label={`Аватар ${nickname}`} title={nickname}>{first}</span>
}
