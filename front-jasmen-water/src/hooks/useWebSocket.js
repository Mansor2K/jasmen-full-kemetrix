import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { baseURL } from '../services/axios'

export function useWebSocket(userId) {
  const [socket, setSocket] = useState(null)
  const [userRealTimeData, setUserRealTimeData] = useState(null)

  useEffect(() => {
    const newSocket = io(baseURL, {
      withCredentials: true,
      transports: ['websocket', 'polling']
    })

    setSocket(newSocket)

    return () => {
      newSocket.disconnect()
    }
  }, [])

  useEffect(() => {
    if (socket && userId) {
      socket.emit('viewUserProfile', userId)

      socket.on('userConsumptionUpdate', (data) => {
        setUserRealTimeData(data)
      })
    }

    return () => {
      if (socket) {
        socket.off('userConsumptionUpdate')
      }
    }
  }, [socket, userId])

  return { socket, userRealTimeData }
}
