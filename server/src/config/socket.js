import { Server } from 'socket.io'
import jwt from 'jsonwebtoken'
import { isAllowedOrigin } from '../app.js'

let io = null

/**
 * Initialize Socket.io on the HTTP server with JWT authentication
 * @param {import('http').Server} httpServer
 */
export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || isAllowedOrigin(origin)) {
          return callback(null, true)
        }
        return callback(new Error('Origin not allowed by Socket.io CORS'), false)
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
  })

  // JWT Authentication middleware for staff sockets
  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.split(' ')[1]
          : null)

      if (!token) {
        return next(new Error('Authentication error: Token required'))
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      socket.user = decoded
      next()
    } catch (err) {
      return next(new Error('Authentication error: Invalid or expired token'))
    }
  })

  io.on('connection', (socket) => {
    const { userId, role, restaurantId } = socket.user || {}

    // Join user-specific room for targeted disconnects (e.g. password reset / deactivation)
    if (userId) {
      socket.join(`user:${userId.toString()}`)
    }

    // Automatically join staff socket to their tenant room
    if (restaurantId) {
      const room = `restaurant:${restaurantId}`
      socket.join(room)
      console.log(`🔌 Staff socket connected: user=${userId} (${role}) joined ${room}`)
    }

    // TODO (Customer Page Socket Integration):
    // Allow customer web pages to join the restaurant room by slug or public channel
    // (e.g., socket.on('join:restaurant', ({ slug }) => { ... })) so customers see real-time
    // dish availability changes and order status updates without authentication.

    socket.on('disconnect', (reason) => {
      // Clean disconnect
    })
  })

  return io
}

/**
 * Get the active Socket.io instance
 */
export const getIO = () => {
  return io
}

/**
 * Emit dish availability change to the restaurant's live room
 * @param {string|ObjectId} restaurantId
 * @param {{ itemId: string, isAvailable: boolean }} data
 */
export const emitMenuAvailability = (restaurantId, data) => {
  if (!io) return
  const room = `restaurant:${restaurantId.toString()}`
  io.to(room).emit('menu:availability', {
    itemId: data.itemId,
    isAvailable: data.isAvailable,
    timestamp: new Date().toISOString(),
  })
}

/**
 * Disconnect all active sockets for a specific user (on deactivation or password reset)
 * @param {string|ObjectId} userId
 */
export const disconnectUserSockets = (userId) => {
  if (!io || !userId) return
  io.in(`user:${userId.toString()}`).disconnectSockets(true)
}
