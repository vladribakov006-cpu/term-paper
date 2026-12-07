// Начальные демонстрационные данные предметной области проекта — игровые комнаты Tetris.
export const initialRooms = [
  {
    id: 1,
    name: 'Комната новичков',
    maxPlayers: 2,
    currentPlayers: 1,
    mode: 'classic',
    status: 'waiting',
    description: 'Спокойная игра и знакомство с механиками.',
    createdAt: '2026-11-01T12:00:00.000Z',
  },
  {
    id: 2,
    name: 'Турнирный зал',
    maxPlayers: 4,
    currentPlayers: 3,
    mode: 'competitive',
    status: 'active',
    description: 'Матчи для тех, кто готов побороться за первое место.',
    createdAt: '2026-11-02T12:00:00.000Z',
  },
  {
    id: 3,
    name: 'Приватная дуэль',
    maxPlayers: 2,
    currentPlayers: 2,
    mode: 'duel',
    status: 'full',
    description: 'Закрытая комната для игры один на один.',
    createdAt: '2026-11-03T12:00:00.000Z',
  },
]
