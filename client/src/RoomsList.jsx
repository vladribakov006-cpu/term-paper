// src/RoomsList.jsx
import React, { useState, useEffect } from 'react';
import { fetchRooms, createRoom, updateRoom, deleteRoom } from './api';
import { useDebounce } from './hooks/useDebounce';

export function RoomsList() {
  const [rooms, setRooms] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Состояния для поиска и пагинации
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 5; // элементов на страницу

  // Задержка на ввод в поиск (500 мс)
  const debouncedSearch = useDebounce(searchTerm, 500);

  // Для формы создания
  const [newRoomName, setNewRoomName] = useState('');

  // 1. ЗАГРУЗКА ДАННЫХ (GET)
  const loadRooms = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetchRooms({
        page,
        limit,
        search: debouncedSearch,
      });

      // Если бэкенд возвращает объект { data: [...], totalPages: 3 }:
      if (response.data.data) {
        setRooms(response.data.data);
        setTotalPages(response.data.totalPages || 1);
      } else {
        // Если бэкенд пока возвращает просто массив:
        setRooms(response.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Ошибка загрузки данных с сервера');
    } finally {
      setIsLoading(false);
    }
  };

  // Перезагружаем при смене страницы или поисковой строки
  useEffect(() => {
    loadRooms();
  }, [page, debouncedSearch]);

  // При новом поиске сбрасываем страницу на 1-ю
  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setPage(1);
  };

  // 2. ОПТИМИСТИЧНОЕ ДОБАВЛЕНИЕ (POST)
  const handleAddRoom = async (e) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;

    const tempId = `temp-${Date.now()}`;
    const optimisticRoom = { id: tempId, name: newRoomName };

    // Сохраняем слепок для отката
    const previousRooms = [...rooms];

    // Мгновенно обновляем интерфейс
    setRooms((prev) => [optimisticRoom, ...prev]);
    setNewRoomName('');

    try {
      const response = await createRoom({ name: optimisticRoom.name });
      // Успех: подменяем временный объект реальным объектом из БД (с настоящим id)
      setRooms((prev) =>
        prev.map((r) => (r.id === tempId ? response.data : r))
      );
    } catch (err) {
      // Откат при ошибке
      setRooms(previousRooms);
      alert('Ошибка добавления: ' + (err.response?.data?.message || err.message));
    }
  };

  // 3. ОПТИМИСТИЧНОЕ УДАЛЕНИЕ (DELETE)
  const handleDeleteRoom = async (id) => {
    const previousRooms = [...rooms];

    // Мгновенно удаляем из UI
    setRooms((prev) => prev.filter((r) => r.id !== id));

    try {
      await deleteRoom(id);
    } catch (err) {
      // Откат при ошибке
      setRooms(previousRooms);
      alert('Ошибка при удалении: ' + (err.response?.data?.message || err.message));
    }
  };

  // 4. ОПТИМИСТИЧНОЕ РЕДАКТИРОВАНИЕ (PUT)
  const handleEditRoom = async (room) => {
    const newName = prompt('Введите новое название комнаты:', room.name);
    if (!newName || newName === room.name) return;

    const previousRooms = [...rooms];

    // Мгновенно обновляем UI
    setRooms((prev) =>
      prev.map((r) => (r.id === room.id ? { ...r, name: newName } : r))
    );

    try {
      const res = await updateRoom(room.id, { ...room, name: newName });
      // Синхронизируем обновленный объект с сервером
      setRooms((prev) =>
        prev.map((r) => (r.id === room.id ? res.data : r))
      );
    } catch (err) {
      // Откат при ошибке
      setRooms(previousRooms);
      alert('Не удалось обновить запись: ' + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div style={{ maxWidth: '600px', margin: '20px auto', fontFamily: 'sans-serif' }}>
      <h2>Управление комнатами</h2>

      {/* Поле поиска с Debounce */}
      <div style={{ marginBottom: '15px' }}>
        <input
          type="text"
          placeholder="Поиск по названию (Debounce)..."
          value={searchTerm}
          onChange={handleSearchChange}
          style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
        />
      </div>

      {/* Форма добавления */}
      <form onSubmit={handleAddRoom} style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        <input
          type="text"
          placeholder="Название новой комнаты"
          value={newRoomName}
          onChange={(e) => setNewRoomName(e.target.value)}
          style={{ flexGrow: 1, padding: '8px' }}
        />
        <button type="submit" style={{ padding: '8px 16px' }}>Добавить</button>
      </form>

      {/* Состояние загрузки */}
      {isLoading && <p style={{ color: 'blue' }}>Загрузка комнат...</p>}

      {/* Состояние ошибки */}
      {error && (
        <div style={{ background: '#ffdddd', padding: '10px', borderRadius: '4px', marginBottom: '10px' }}>
          <p style={{ color: 'red', margin: 0 }}>{error}</p>
          <button onClick={loadRooms} style={{ marginTop: '5px' }}>Повторить попытку</button>
        </div>
      )}

      {/* Список элементов */}
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {rooms.map((room) => (
          <li
            key={room.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '10px',
              borderBottom: '1px solid #eee',
              opacity: String(room.id).startsWith('temp-') ? 0.5 : 1, // подсветка оптимистичного элемента
            }}
          >
            <span>
              <strong>{room.name}</strong>{' '}
              {String(room.id).startsWith('temp-') && <em>(сохранение...)</em>}
            </span>
            <div style={{ display: 'flex', gap: '5px' }}>
              <button onClick={() => handleEditRoom(room)}>Ред.</button>
              <button onClick={() => handleDeleteRoom(room.id)} style={{ color: 'red' }}>Удалить</button>
            </div>
          </li>
        ))}
      </ul>

      {rooms.length === 0 && !isLoading && !error && <p>Комнаты не найдены</p>}

      {/* Пагинация */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px' }}>
        <button
          disabled={page <= 1 || isLoading}
          onClick={() => setPage((prev) => prev - 1)}
        >
          « Назад
        </button>
        <span>Страница {page} {totalPages > 1 && `из ${totalPages}`}</span>
        <button
          disabled={page >= totalPages || isLoading}
          onClick={() => setPage((prev) => prev + 1)}
        >
          Вперёд »
        </button>
      </div>
    </div>
  );
}