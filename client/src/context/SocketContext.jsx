import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'

const SocketContext = createContext(null)

const getSocketUrl = () => {
  // In dev mode only: dev proxy, LAN or tunnel detection
  if (import.meta.env.DEV) {
    const envUrl = import.meta.env.VITE_API_URL
    if (
      typeof window !== 'undefined' &&
      window.location.hostname &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      if (!envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1')) {
        return `${window.location.protocol}//${window.location.hostname}:5001`
      }
      return envUrl
    }
    return envUrl || 'http://localhost:5001'
  }

  // In production builds, ALWAYS use VITE_API_URL directly without any dev tricks
  return import.meta.env.VITE_API_URL || ''
}

const SOCKET_URL = getSocketUrl()

export const SocketProvider = ({ children }) => {
  const { token, isAuthenticated } = useAuth()
  const [isConnected, setIsConnected] = useState(false)
  const [reconnectTrigger, setReconnectTrigger] = useState(0)
  const socketRef = useRef(null)

  useEffect(() => {
    if (!isAuthenticated || !token) {
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
        setIsConnected(false)
      }
      return
    }

    // Connect to WebSocket with JWT token
    const socket = io(SOCKET_URL, {
      auth: { token },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    })

    socketRef.current = socket

    socket.on('connect', () => {
      setIsConnected(true)
      // Increment reconnectTrigger so pages can refetch
      setReconnectTrigger((prev) => prev + 1)
    })

    socket.on('disconnect', () => {
      setIsConnected(false)
    })

    socket.on('connect_error', (err) => {
      setIsConnected(false)
    })

    // Refetch when tab becomes visible again
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setReconnectTrigger((prev) => prev + 1)
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    // 30-second fallback polling interval
    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        setReconnectTrigger((prev) => prev + 1)
      }
    }, 30000)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      clearInterval(pollInterval)
      socket.disconnect()
      socketRef.current = null
      setIsConnected(false)
    }
  }, [token, isAuthenticated])

  const subscribe = useCallback((event, callback) => {
    const s = socketRef.current
    if (!s) return () => {}
    s.on(event, callback)
    return () => {
      s.off(event, callback)
    }
  }, [])

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        isConnected,
        reconnectTrigger,
        subscribe,
      }}
    >
      {children}
    </SocketContext.Provider>
  )
}

export const useSocket = () => {
  const context = useContext(SocketContext)
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider')
  }
  return context
}
