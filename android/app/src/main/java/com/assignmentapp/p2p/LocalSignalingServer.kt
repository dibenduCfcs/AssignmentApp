package com.assignmentapp.p2p

import java.net.InetSocketAddress
import org.java_websocket.WebSocket
import org.java_websocket.handshake.ClientHandshake
import org.java_websocket.server.WebSocketServer
import org.json.JSONObject

interface SignalingServerListener {
  fun onServerStarted(port: Int)
  fun onServerError(message: String)
  fun onClientJoined(clientIp: String, clientName: String)
  fun onClientDisconnected(reason: String, remote: Boolean)
  fun onSignalingMessage(json: JSONObject)
}

class LocalSignalingServer(
    private val port: Int,
    private val expectedRoomId: String,
    private val hostDeviceName: String,
    private val listener: SignalingServerListener,
) : WebSocketServer(InetSocketAddress(port)) {

  @Volatile private var activeClient: WebSocket? = null
  @Volatile private var activeClientName: String = ""

  init {
    isReuseAddr = true
    connectionLostTimeout = 10
  }

  override fun onStart() {
    listener.onServerStarted(port)
  }

  override fun onOpen(conn: WebSocket, handshake: ClientHandshake) {
    // Wait for explicit 'join' message before accepting peer
  }

  override fun onMessage(conn: WebSocket, message: String) {
    val json =
        try {
          JSONObject(message)
        } catch (_: Exception) {
          return
        }

    val type = json.optString("type")
    if (type == SignalingProtocol.TYPE_JOIN) {
      val roomId = json.optString("roomId").trim()
      val clientName = json.optString("deviceName").ifBlank { "Client" }

      if (!roomId.equals(expectedRoomId, ignoreCase = true)) {
        conn.send(
            SignalingProtocol.joinAck(
                    accepted = false,
                    hostName = hostDeviceName,
                    roomId = expectedRoomId,
                    reason = "Invalid Room ID. Expected $expectedRoomId",
                )
                .toString(),
        )
        conn.close(4001, "Invalid Room ID")
        return
      }

      val existing = activeClient
      if (existing != null && existing != conn && existing.isOpen) {
        conn.send(
            SignalingProtocol.joinAck(
                    accepted = false,
                    hostName = hostDeviceName,
                    roomId = expectedRoomId,
                    reason = "Host room already has an active peer",
                )
                .toString(),
        )
        conn.close(4002, "Room Occupied")
        return
      }

      activeClient = conn
      activeClientName = clientName
      val clientIp = conn.remoteSocketAddress?.address?.hostAddress ?: "0.0.0.0"
      conn.send(
          SignalingProtocol.joinAck(
                  accepted = true,
                  hostName = hostDeviceName,
                  roomId = expectedRoomId,
              )
              .toString(),
      )
      listener.onClientJoined(clientIp, clientName)
      return
    }

    if (conn == activeClient) {
      listener.onSignalingMessage(json)
    }
  }

  override fun onClose(conn: WebSocket, code: Int, reason: String, remote: Boolean) {
    if (conn == activeClient) {
      activeClient = null
      activeClientName = ""
      val cleanReason = reason.ifBlank { if (remote) "Client disconnected" else "Connection closed" }
      listener.onClientDisconnected(cleanReason, remote)
    }
  }

  override fun onError(conn: WebSocket?, ex: Exception) {
    if (conn == null) {
      listener.onServerError(ex.message ?: "Local signaling server error")
    } else if (conn == activeClient) {
      listener.onClientDisconnected(ex.message ?: "Client socket error", true)
    }
  }

  fun sendJson(json: JSONObject): Boolean {
    val client = activeClient ?: return false
    if (!client.isOpen) return false
    return try {
      client.send(json.toString())
      true
    } catch (_: Exception) {
      false
    }
  }

  fun hasActiveClient(): Boolean = activeClient?.isOpen == true

  fun stopSafely() {
    try {
      activeClient?.close(1000, "Server stopped")
      activeClient = null
    } catch (_: Exception) {}
    try {
      stop(1000)
    } catch (_: Exception) {}
  }
}
