package com.assignmentapp.p2p

import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.annotations.ReactModule
import org.json.JSONObject

@ReactModule(name = NativeLocalPeerCallSpec.NAME)
class LocalPeerCallModule(reactContext: ReactApplicationContext) :
    NativeLocalPeerCallSpec(reactContext), LifecycleEventListener {

  private val mainHandler = Handler(Looper.getMainLooper())
  private val nsdManager = NsdDiscoveryManager(reactContext.applicationContext)
  private val networkMonitor =
      NetworkMonitor(reactContext.applicationContext) { isConnected, localIp, reason ->
        emitNetworkStatus(isConnected, localIp, reason)
        handleNetworkTransition(isConnected, reason)
      }

  private var signalingServer: LocalSignalingServer? = null
  private var signalingClient: LocalSignalingClient? = null
  private var webRtcManager: WebRtcCallManager? = null

  @Volatile private var mode: String = "idle" // "idle" | "host" | "client"
  @Volatile private var connectionState: String = "idle"
  @Volatile private var callState: String = "idle"
  @Volatile private var currentPort: Int = 8888
  @Volatile private var currentRoomId: String = ""
  @Volatile private var currentDeviceName: String = LocalNetworkHelper.getDeviceName()
  @Volatile private var peerName: String = ""
  @Volatile private var peerIp: String = ""
  @Volatile private var iceState: String = "NEW"
  @Volatile private var nsdServiceName: String = ""
  @Volatile private var explicitDisconnect: Boolean = false
  @Volatile private var reconnectAttempt: Int = 0
  @Volatile private var isNetworkAvailable: Boolean = true

  private var lastHostIp: String = ""
  private var lastHostPort: Int = 8888
  private var pendingReconnectRunnable: Runnable? = null
  private var pendingConnectPromise: Promise? = null
  private var pendingServerStartPromise: Promise? = null

  init {
    reactContext.addLifecycleEventListener(this)
    isNetworkAvailable = LocalNetworkHelper.isLocalWifiOrHotspotUp(reactContext.applicationContext)
    networkMonitor.start()
  }

  override fun getLocalIpAddress(promise: Promise) {
    promise.resolve(LocalNetworkHelper.getLocalIpAddress())
  }

  override fun getDeviceName(promise: Promise) {
    promise.resolve(LocalNetworkHelper.getDeviceName())
  }

  @Synchronized
  override fun startLocalServer(port: Double, roomId: String, deviceName: String, promise: Promise) {
    val targetPort = port.toInt().coerceIn(1024, 65535)
    val cleanRoomId = roomId.trim().ifEmpty { "ROOM-1001" }
    val cleanDeviceName = deviceName.trim().ifEmpty { LocalNetworkHelper.getDeviceName() }

    stopEverythingInternal(resetMode = false)

    mode = "host"
    currentPort = targetPort
    currentRoomId = cleanRoomId
    currentDeviceName = cleanDeviceName
    connectionState = "waiting"
    callState = "idle"
    peerName = ""
    peerIp = ""
    iceState = "NEW"

    val localIp = LocalNetworkHelper.getLocalIpAddress()
    if (localIp == "0.0.0.0") {
      mode = "idle"
      connectionState = "error"
      promise.reject(
          "NETWORK_UNAVAILABLE",
          "Connect to a Wi-Fi network or enable a mobile hotspot before starting the Host server.",
      )
      return
    }

    pendingServerStartPromise = promise

    val server =
        LocalSignalingServer(
            port = targetPort,
            expectedRoomId = cleanRoomId,
            hostDeviceName = cleanDeviceName,
            listener =
                object : SignalingServerListener {
                  override fun onServerStarted(port: Int) {
                    nsdManager.registerService(
                        port = port,
                        roomId = cleanRoomId,
                        deviceName = cleanDeviceName,
                        onRegistered = { registeredName ->
                          nsdServiceName = registeredName
                          emitServerState(
                              status = "running",
                              ip = localIp,
                              port = port,
                              roomId = cleanRoomId,
                              nsdRegistered = true,
                              nsdServiceName = registeredName,
                              message = "Host server running & discoverable via NSD",
                          )
                        },
                        onFailed = { err ->
                          nsdServiceName = ""
                          emitServerState(
                              status = "running",
                              ip = localIp,
                              port = port,
                              roomId = cleanRoomId,
                              nsdRegistered = false,
                              nsdServiceName = "",
                              message = "Server running (NSD unavailable: $err)",
                          )
                        },
                    )

                    emitConnectionState(
                        state = "waiting",
                        peerName = "",
                        peerIp = "",
                        port = port,
                        roomId = cleanRoomId,
                        reason = "Waiting for Client connection",
                    )

                    val map =
                        Arguments.createMap().apply {
                          putString("ip", localIp)
                          putInt("port", port)
                          putString("roomId", cleanRoomId)
                          putString("deviceName", cleanDeviceName)
                          putBoolean("isRunning", true)
                          putString("nsdServiceName", nsdServiceName)
                        }
                    pendingServerStartPromise?.resolve(map)
                    pendingServerStartPromise = null
                  }

                  override fun onServerError(message: String) {
                    emitPeerError("SERVER_ERROR", message, recoverable = true)
                    pendingServerStartPromise?.reject("SERVER_ERROR", message)
                    pendingServerStartPromise = null
                    emitServerState(
                        status = "error",
                        ip = localIp,
                        port = targetPort,
                        roomId = cleanRoomId,
                        nsdRegistered = false,
                        nsdServiceName = "",
                        message = message,
                    )
                  }

                  override fun onClientJoined(clientIp: String, clientName: String) {
                    peerName = clientName
                    peerIp = clientIp
                    emitConnectionState(
                        state = "connected",
                        peerName = clientName,
                        peerIp = clientIp,
                        port = currentPort,
                        roomId = currentRoomId,
                        reason = "Client joined room",
                    )
                  }

                  override fun onClientDisconnected(reason: String, remote: Boolean) {
                    val activeCall = callState != "idle"
                    if (activeCall) {
                      cleanupCallOnly("ended", "Peer disconnected during call")
                    }
                    peerName = ""
                    peerIp = ""
                    emitConnectionState(
                        state = "waiting",
                        peerName = "",
                        peerIp = "",
                        port = currentPort,
                        roomId = currentRoomId,
                        reason = reason,
                    )
                  }

                  override fun onSignalingMessage(json: JSONObject) {
                    handleIncomingSignalingMessage(json)
                  }
                },
        )

    signalingServer = server
    try {
      server.start()
    } catch (e: Exception) {
      signalingServer = null
      pendingServerStartPromise = null
      mode = "idle"
      connectionState = "error"
      promise.reject("SERVER_START_FAILED", e.message ?: "Unable to start local server")
    }
  }

  @Synchronized
  override fun stopLocalServer(promise: Promise) {
    stopEverythingInternal(resetMode = true)
    emitServerState(
        status = "stopped",
        ip = LocalNetworkHelper.getLocalIpAddress(),
        port = currentPort,
        roomId = currentRoomId,
        nsdRegistered = false,
        nsdServiceName = "",
        message = "Host server stopped",
    )
    promise.resolve(null)
  }

  override fun startDiscovery(promise: Promise) {
    nsdManager.startDiscovery(
        onPeerFound = { host ->
          val map =
              Arguments.createMap().apply {
                putString("serviceName", host.serviceName)
                putString("deviceName", host.deviceName)
                putString("ip", host.ip)
                putInt("port", host.port)
                putString("roomId", host.roomId)
              }
          emitOnPeerDiscovered(map)
        },
        onPeerLost = { serviceName ->
          val map = Arguments.createMap().apply { putString("serviceName", serviceName) }
          emitOnPeerLost(map)
        },
        onError = { message ->
          emitPeerError("NSD_DISCOVERY_ERROR", message, recoverable = true)
        },
    )
    promise.resolve(null)
  }

  override fun stopDiscovery(promise: Promise) {
    nsdManager.stopDiscovery()
    promise.resolve(null)
  }

  @Synchronized
  override fun connectToHost(
      ip: String,
      port: Double,
      roomId: String,
      deviceName: String,
      promise: Promise,
  ) {
    val cleanIp = ip.trim()
    val targetPort = port.toInt().coerceIn(1, 65535)
    val cleanRoomId = roomId.trim()
    val cleanDeviceName = deviceName.trim().ifEmpty { LocalNetworkHelper.getDeviceName() }

    if (cleanIp.isEmpty() || cleanRoomId.isEmpty()) {
      promise.reject("INVALID_INPUT", "Host IP address and Room ID are required")
      return
    }

    cancelPendingReconnect()
    cleanupClientSocketOnly()
    cleanupCallOnly("idle", "")

    mode = "client"
    explicitDisconnect = false
    reconnectAttempt = 0
    lastHostIp = cleanIp
    lastHostPort = targetPort
    currentPort = targetPort
    currentRoomId = cleanRoomId
    currentDeviceName = cleanDeviceName
    peerIp = cleanIp
    peerName = ""

    pendingConnectPromise = promise
    openClientConnection(cleanIp, targetPort, cleanRoomId, cleanDeviceName)
  }

  private fun openClientConnection(
      ip: String,
      port: Int,
      roomId: String,
      deviceName: String,
  ) {
    emitConnectionState(
        state = if (reconnectAttempt > 0) "reconnecting" else "connecting",
        peerName = peerName,
        peerIp = ip,
        port = port,
        roomId = roomId,
        reason =
            if (reconnectAttempt > 0) "Reconnecting to $ip:$port (attempt $reconnectAttempt)"
            else "Connecting to $ip:$port",
        attempt = reconnectAttempt,
    )

    val client =
        LocalSignalingClient(
            hostIp = ip,
            port = port,
            roomId = roomId,
            deviceName = deviceName,
            listener =
                object : SignalingClientListener {
                  override fun onConnected(hostName: String) {
                    cancelPendingReconnect()
                    reconnectAttempt = 0
                    peerName = hostName
                    peerIp = ip
                    emitConnectionState(
                        state = "connected",
                        peerName = hostName,
                        peerIp = ip,
                        port = port,
                        roomId = roomId,
                        reason = "Connected to $hostName",
                    )
                    pendingConnectPromise?.resolve(null)
                    pendingConnectPromise = null
                  }

                  override fun onJoinRejected(reason: String) {
                    explicitDisconnect = true
                    cancelPendingReconnect()
                    emitConnectionState(
                        state = "error",
                        peerName = "",
                        peerIp = ip,
                        port = port,
                        roomId = roomId,
                        reason = reason,
                    )
                    emitPeerError("JOIN_REJECTED", reason, recoverable = true)
                    pendingConnectPromise?.reject("JOIN_REJECTED", reason)
                    pendingConnectPromise = null
                  }

                  override fun onDisconnected(reason: String, remote: Boolean) {
                    if (callState != "idle") {
                      cleanupCallOnly("ended", "Connection lost during call")
                    }
                    pendingConnectPromise?.reject("CONNECTION_FAILED", reason)
                    pendingConnectPromise = null

                    if (explicitDisconnect || mode != "client") {
                      emitConnectionState(
                          state = "disconnected",
                          peerName = "",
                          peerIp = ip,
                          port = port,
                          roomId = roomId,
                          reason = reason,
                      )
                      return
                    }

                    emitConnectionState(
                        state = "disconnected",
                        peerName = peerName,
                        peerIp = ip,
                        port = port,
                        roomId = roomId,
                        reason = reason,
                    )
                    scheduleAutoReconnect()
                  }

                  override fun onError(message: String) {
                    emitPeerError("SOCKET_ERROR", message, recoverable = true)
                  }

                  override fun onSignalingMessage(json: JSONObject) {
                    handleIncomingSignalingMessage(json)
                  }
                },
        )

    signalingClient = client
    try {
      client.connectionLostTimeout = 10
      client.connect()
    } catch (e: Exception) {
      pendingConnectPromise?.reject("CONNECTION_FAILED", e.message ?: "Failed to connect")
      pendingConnectPromise = null
      emitConnectionState(
          state = "error",
          peerName = "",
          peerIp = ip,
          port = port,
          roomId = roomId,
          reason = e.message ?: "Connection error",
      )
    }
  }

  @Synchronized
  override fun disconnectFromHost(promise: Promise) {
    explicitDisconnect = true
    cancelPendingReconnect()
    cleanupCallOnly("idle", "")
    cleanupClientSocketOnly()
    mode = "idle"
    peerName = ""
    peerIp = ""
    emitConnectionState(
        state = "disconnected",
        peerName = "",
        peerIp = "",
        port = currentPort,
        roomId = currentRoomId,
        reason = "Disconnected by user",
    )
    promise.resolve(null)
  }

  @Synchronized
  override fun reconnectToHost(promise: Promise) {
    if (lastHostIp.isEmpty() || currentRoomId.isEmpty()) {
      promise.reject("NO_PREVIOUS_HOST", "No previous host connection details available")
      return
    }
    cancelPendingReconnect()
    cleanupClientSocketOnly()
    explicitDisconnect = false
    reconnectAttempt = 1
    mode = "client"
    pendingConnectPromise = promise
    openClientConnection(lastHostIp, lastHostPort, currentRoomId, currentDeviceName)
  }

  @Synchronized
  override fun startVideoCall(promise: Promise) {
    if (mode != "client" || signalingClient?.isOpen != true) {
      promise.reject("NOT_CONNECTED", "Connect to a Host before starting a video call")
      return
    }
    if (callState != "idle") {
      promise.reject("CALL_IN_PROGRESS", "A call is already active")
      return
    }
    emitCallState("calling", peerName, "Ringing host...", iceState)
    val sent = sendSignaling(SignalingProtocol.callRequest(currentDeviceName, currentRoomId))
    if (sent) {
      promise.resolve(null)
    } else {
      emitCallState("idle", peerName, "Failed to send call request", iceState)
      promise.reject("SIGNALING_FAILED", "Could not send call request to Host")
    }
  }

  @Synchronized
  override fun acceptCall(promise: Promise) {
    if (mode != "host" || callState != "incoming") {
      promise.reject("NO_INCOMING_CALL", "No incoming call to accept")
      return
    }
    val sent = sendSignaling(SignalingProtocol.callAccepted(currentDeviceName))
    if (!sent) {
      promise.reject("SIGNALING_FAILED", "Client connection unavailable")
      return
    }
    startWebRtcSession(isOfferer = false)
    emitCallState("connecting", peerName, "Establishing peer-to-peer media...", iceState)
    promise.resolve(null)
  }

  @Synchronized
  override fun rejectCall(reason: String, promise: Promise) {
    if (mode != "host") {
      promise.resolve(null)
      return
    }
    val cleanReason = reason.ifBlank { "Call declined by host" }
    sendSignaling(SignalingProtocol.callRejected(cleanReason))
    emitCallState("idle", peerName, cleanReason, "NEW")
    promise.resolve(null)
  }

  override fun switchCamera(promise: Promise) {
    val rtc = webRtcManager
    if (rtc == null) {
      promise.reject("NO_ACTIVE_CALL", "Camera switch is available during an active call")
      return
    }
    rtc.switchCamera(
        onResult = { isFront -> promise.resolve(isFront) },
        onError = { err -> promise.reject("SWITCH_CAMERA_FAILED", err) },
    )
  }

  override fun toggleMicrophone(promise: Promise) {
    val rtc = webRtcManager
    if (rtc == null) {
      promise.reject("NO_ACTIVE_CALL", "Microphone toggle is available during an active call")
      return
    }
    rtc.toggleMicrophone { isMuted ->
      sendSignaling(SignalingProtocol.mediaState(isMuted, rtc.isCameraEnabled))
      promise.resolve(isMuted)
    }
  }

  override fun toggleCamera(promise: Promise) {
    val rtc = webRtcManager
    if (rtc == null) {
      promise.reject("NO_ACTIVE_CALL", "Camera toggle is available during an active call")
      return
    }
    rtc.toggleCamera { isCameraEnabled ->
      sendSignaling(SignalingProtocol.mediaState(rtc.isMuted, isCameraEnabled))
      promise.resolve(isCameraEnabled)
    }
  }

  override fun toggleSpeakerphone(promise: Promise) {
    val rtc = webRtcManager
    if (rtc == null) {
      promise.reject("NO_ACTIVE_CALL", "Speaker toggle is available during an active call")
      return
    }
    rtc.toggleSpeakerphone { isSpeakerOn -> promise.resolve(isSpeakerOn) }
  }

  @Synchronized
  override fun endCall(promise: Promise) {
    if (callState != "idle") {
      sendSignaling(SignalingProtocol.callEnded(currentDeviceName))
    }
    cleanupCallOnly("ended", "Call ended")
    promise.resolve(null)
  }

  override fun handleAppStateChange(state: String, promise: Promise) {
    val isBackground = state == "background" || state == "inactive"
    webRtcManager?.handleAppBackgrounded(isBackground)
    promise.resolve(null)
  }

  @Synchronized
  override fun cleanupAllResources(promise: Promise) {
    stopEverythingInternal(resetMode = true)
    promise.resolve(null)
  }

  override fun getDiagnostics(promise: Promise) {
    val rtc = webRtcManager
    val map =
        Arguments.createMap().apply {
          putString("mode", mode)
          putString("connectionState", connectionState)
          putString("callState", callState)
          putString("localIp", LocalNetworkHelper.getLocalIpAddress())
          putInt("port", currentPort)
          putString("roomId", currentRoomId)
          putString("peerName", peerName)
          putString("peerIp", peerIp)
          putBoolean("isMuted", rtc?.isMuted ?: false)
          putBoolean("isCameraEnabled", rtc?.isCameraEnabled ?: true)
          putBoolean("isFrontCamera", rtc?.isFrontCamera ?: true)
          putBoolean("isSpeakerOn", rtc?.isSpeakerOn ?: true)
          putString("iceConnectionState", iceState)
          putBoolean("isNetworkAvailable", isNetworkAvailable)
        }
    promise.resolve(map)
  }

  private fun handleIncomingSignalingMessage(json: JSONObject) {
    when (json.optString("type")) {
      SignalingProtocol.TYPE_CALL_REQUEST -> {
        if (mode != "host") return
        val callerName = json.optString("callerName").ifBlank { peerName.ifBlank { "Client" } }
        val roomId = json.optString("roomId").ifBlank { currentRoomId }
        peerName = callerName
        emitCallState("incoming", callerName, "Incoming video call", iceState)
        val payload =
            Arguments.createMap().apply {
              putString("callerName", callerName)
              putString("callerIp", peerIp)
              putString("roomId", roomId)
            }
        emitOnIncomingCall(payload)
      }

      SignalingProtocol.TYPE_CALL_ACCEPTED -> {
        if (mode != "client") return
        val hostName = json.optString("hostName").ifBlank { peerName.ifBlank { "Host" } }
        peerName = hostName
        emitCallState("connecting", hostName, "Call accepted, negotiating media...", iceState)
        startWebRtcSession(isOfferer = true)
      }

      SignalingProtocol.TYPE_CALL_REJECTED -> {
        if (mode != "client") return
        val reason = json.optString("reason").ifBlank { "Call rejected by host" }
        cleanupCallOnly("rejected", reason)
      }

      SignalingProtocol.TYPE_CALL_ENDED -> {
        val endedBy = json.optString("endedBy").ifBlank { peerName.ifBlank { "Peer" } }
        cleanupCallOnly("ended", "Call ended by $endedBy")
      }

      SignalingProtocol.TYPE_SDP_OFFER -> {
        val sdp = json.optString("sdp")
        if (sdp.isNotEmpty()) {
          webRtcManager?.handleRemoteOffer(sdp)
        }
      }

      SignalingProtocol.TYPE_SDP_ANSWER -> {
        val sdp = json.optString("sdp")
        if (sdp.isNotEmpty()) {
          webRtcManager?.handleRemoteAnswer(sdp)
        }
      }

      SignalingProtocol.TYPE_ICE_CANDIDATE -> {
        val candidate = json.optString("candidate")
        if (candidate.isNotEmpty()) {
          val sdpMid = json.optString("sdpMid")
          val sdpMLineIndex = json.optInt("sdpMLineIndex", 0)
          webRtcManager?.addRemoteIceCandidate(sdpMid.ifEmpty { null }, sdpMLineIndex, candidate)
        }
      }

      SignalingProtocol.TYPE_MEDIA_STATE -> {
        val map =
            Arguments.createMap().apply {
              putBoolean("isMuted", json.optBoolean("isMuted", false))
              putBoolean("isCameraEnabled", json.optBoolean("isCameraEnabled", true))
            }
        emitOnRemoteMediaStateChanged(map)
      }
    }
  }

  private fun startWebRtcSession(isOfferer: Boolean) {
    webRtcManager?.dispose()
    val manager =
        WebRtcCallManager(
            context = reactApplicationContext.applicationContext,
            listener =
                object : WebRtcCallListener {
                  override fun onLocalSdpOffer(sdp: String) {
                    sendSignaling(SignalingProtocol.sdpOffer(sdp))
                  }

                  override fun onLocalSdpAnswer(sdp: String) {
                    sendSignaling(SignalingProtocol.sdpAnswer(sdp))
                  }

                  override fun onLocalIceCandidate(
                      sdpMid: String?,
                      sdpMLineIndex: Int,
                      candidate: String,
                  ) {
                    sendSignaling(SignalingProtocol.iceCandidate(sdpMid, sdpMLineIndex, candidate))
                  }

                  override fun onIceConnectionStateChanged(state: String) {
                    iceState = state
                    when (state) {
                      "CONNECTED", "COMPLETED" -> {
                        emitCallState("active", peerName, "Connected via local WebRTC", state)
                      }
                      "DISCONNECTED" -> {
                        emitCallState("reconnecting", peerName, "Media connection interrupted", state)
                      }
                      "FAILED" -> {
                        cleanupCallOnly("ended", "Peer-to-peer media connection failed")
                      }
                    }
                  }

                  override fun onAudioInterruption(interrupted: Boolean) {
                    if (interrupted) {
                      emitPeerError(
                          "AUDIO_INTERRUPTED",
                          "Audio paused due to system audio interruption",
                          recoverable = true,
                      )
                    }
                  }

                  override fun onWebRtcError(message: String) {
                    emitPeerError("WEBRTC_ERROR", message, recoverable = true)
                  }
                },
        )
    webRtcManager = manager
    manager.startSession(isOfferer = isOfferer) {}
  }

  private fun sendSignaling(json: JSONObject): Boolean =
      when (mode) {
        "host" -> signalingServer?.sendJson(json) ?: false
        "client" -> signalingClient?.sendJson(json) ?: false
        else -> false
      }

  private fun scheduleAutoReconnect() {
    if (explicitDisconnect || mode != "client" || lastHostIp.isEmpty()) return
    if (reconnectAttempt >= 3) {
      emitConnectionState(
          state = "disconnected",
          peerName = "",
          peerIp = lastHostIp,
          port = lastHostPort,
          roomId = currentRoomId,
          reason = "Unable to reconnect after 3 attempts",
          attempt = reconnectAttempt,
      )
      return
    }
    reconnectAttempt += 1
    val delayMs = (reconnectAttempt * 2000L)
    cancelPendingReconnect()
    val runnable = Runnable {
      if (!explicitDisconnect && mode == "client" && isNetworkAvailable) {
        openClientConnection(lastHostIp, lastHostPort, currentRoomId, currentDeviceName)
      }
    }
    pendingReconnectRunnable = runnable
    mainHandler.postDelayed(runnable, delayMs)
  }

  private fun cancelPendingReconnect() {
    pendingReconnectRunnable?.let { mainHandler.removeCallbacks(it) }
    pendingReconnectRunnable = null
  }

  private fun handleNetworkTransition(isConnected: Boolean, reason: String) {
    isNetworkAvailable = isConnected
    if (!isConnected && callState != "idle") {
      cleanupCallOnly("ended", reason)
    }
    if (isConnected && mode == "client" && !explicitDisconnect && connectionState == "disconnected") {
      reconnectAttempt = 1
      mainHandler.post {
        if (!explicitDisconnect && mode == "client") {
          openClientConnection(lastHostIp, lastHostPort, currentRoomId, currentDeviceName)
        }
      }
    }
  }

  private fun cleanupCallOnly(emitEndState: String, reason: String) {
    val wasInCall = callState != "idle"
    webRtcManager?.dispose()
    webRtcManager = null
    iceState = "NEW"
    if (wasInCall || emitEndState == "rejected" || emitEndState == "ended") {
      emitCallState(emitEndState, peerName, reason, "CLOSED")
      callState = "idle"
    }
  }

  private fun cleanupClientSocketOnly() {
    signalingClient?.closeSafely()
    signalingClient = null
  }

  private fun stopEverythingInternal(resetMode: Boolean) {
    explicitDisconnect = true
    cancelPendingReconnect()
    cleanupCallOnly("idle", "")
    nsdManager.stopDiscovery()
    nsdManager.unregisterService()
    cleanupClientSocketOnly()
    signalingServer?.stopSafely()
    signalingServer = null
    pendingConnectPromise = null
    pendingServerStartPromise = null
    if (resetMode) {
      mode = "idle"
      connectionState = "idle"
      callState = "idle"
      peerName = ""
      peerIp = ""
      nsdServiceName = ""
    }
  }

  private fun emitServerState(
      status: String,
      ip: String,
      port: Int,
      roomId: String,
      nsdRegistered: Boolean,
      nsdServiceName: String,
      message: String,
  ) {
    val map =
        Arguments.createMap().apply {
          putString("status", status)
          putString("ip", ip)
          putInt("port", port)
          putString("roomId", roomId)
          putBoolean("nsdRegistered", nsdRegistered)
          putString("nsdServiceName", nsdServiceName)
          putString("message", message)
        }
    emitOnServerStateChanged(map)
  }

  private fun emitConnectionState(
      state: String,
      peerName: String,
      peerIp: String,
      port: Int,
      roomId: String,
      reason: String,
      attempt: Int = reconnectAttempt,
  ) {
    connectionState = state
    val map =
        Arguments.createMap().apply {
          putString("state", state)
          putString("peerName", peerName)
          putString("peerIp", peerIp)
          putInt("port", port)
          putString("roomId", roomId)
          putString("reason", reason)
          putInt("reconnectAttempt", attempt)
        }
    emitOnConnectionStateChanged(map)
  }

  private fun emitCallState(state: String, peer: String, reason: String, ice: String) {
    callState = state
    val map =
        Arguments.createMap().apply {
          putString("state", state)
          putString("peerName", peer)
          putString("reason", reason)
          putString("iceState", ice)
        }
    emitOnCallStateChanged(map)
  }

  private fun emitNetworkStatus(isConnected: Boolean, localIp: String, reason: String) {
    val map =
        Arguments.createMap().apply {
          putBoolean("isConnected", isConnected)
          putString("localIp", localIp)
          putString("reason", reason)
        }
    emitOnNetworkStatusChanged(map)
  }

  private fun emitPeerError(code: String, message: String, recoverable: Boolean) {
    val map =
        Arguments.createMap().apply {
          putString("code", code)
          putString("message", message)
          putBoolean("recoverable", recoverable)
        }
    emitOnError(map)
  }

  override fun onHostResume() {
    webRtcManager?.handleAppBackgrounded(false)
  }

  override fun onHostPause() {
    webRtcManager?.handleAppBackgrounded(true)
  }

  override fun onHostDestroy() {
    networkMonitor.stop()
    stopEverythingInternal(resetMode = true)
  }

  override fun invalidate() {
    networkMonitor.stop()
    stopEverythingInternal(resetMode = true)
    super.invalidate()
  }
}
