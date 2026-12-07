import { useEffect, useState } from 'react'

// Универсальный хук: лениво читает данные и синхронизирует состояние с localStorage.
export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key)
      return saved !== null ? JSON.parse(saved) : initialValue
    } catch (error) {
      console.error('Не удалось прочитать localStorage:', error)
      return initialValue
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch (error) {
      console.error('Не удалось сохранить данные:', error)
    }
  }, [key, value])

  return [value, setValue]
}
