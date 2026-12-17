package com.assignmentapp.p2p

import java.net.URI
import org.java_websocket.client.WebSocketClient
import org.java_websocket.handshake.ServerHandshake
import org.json.JSONObject

interface SignalingClientListener {
  fun onConnected(hostName: String)
  fun onJoinRejected(reason: String)
  fun onDisconnected(reason: String, remote: Boolean)
  fun onError(message: String)
  fun onSignalingMessage(json: JSONObject)
}

class LocalSignalingClient(
    hostIp: String,
    port: Int,
    private val roomId: String,
    private val deviceName: String,
    private val listener: SignalingClientListener,
) : WebSocketClient(URI("ws://$hostIp:$port")) {

  @Volatile private var isJoined = false
  @Volatile private var closedExplicitly = false

  init {
    connectionLostTimeout = 10
  }

  override fun onOpen(handshakedata: ServerHandshake) {
    send(SignalingProtocol.join(roomId, deviceName).toString())
  }

  override fun onMessage(message: String) {
    val json =
        try {
          JSONObject(message)
        } catch (_: Exception) {
          return
        }

    val type = json.optString("type")
    if (type == SignalingProtocol.TYPE_JOIN_ACK) {
      val accepted = json.optBoolean("accepted", false)
      val hostName = json.optString("hostName").ifBlank { "Host" }
      val reason = json.optString("reason").ifBlank { "Join rejected by host" }
      if (accepted) {
        isJoined = true
        listener.onConnected(hostName)
      } else {
        closedExplicitly = true
        listener.onJoinRejected(reason)
        close(1000, reason)
      }
      return
    }

    if (isJoined) {
      listener.onSignalingMessage(json)
    }
  }

  override fun onClose(code: Int, reason: String, remote: Boolean) {
    val wasJoined = isJoined
    isJoined = false
    if (closedExplicitly) return
    val cleanReason =
        reason.ifBlank {
          if (wasJoined) "Disconnected from host" else "Could not connect to host"
        }
    listener.onDisconnected(cleanReason, remote)
  }

  override fun onError(ex: Exception) {
    if (!closedExplicitly) {
      listener.onError(ex.message ?: "WebSocket connection failed")
    }
  }

  fun sendJson(json: JSONObject): Boolean {
    if (!isOpen) return false
    return try {
      send(json.toString())
      true
    } catch (_: Exception) {
      false
    }
  }

  fun closeSafely() {
    closedExplicitly = true
    isJoined = false
    try {
      close(1000, "Client disconnected")
    } catch (_: Exception) {}
  }
}
