package com.assignmentapp.p2p

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import org.webrtc.AudioSource
import org.webrtc.AudioTrack
import org.webrtc.Camera1Enumerator
import org.webrtc.Camera2Enumerator
import org.webrtc.CameraEnumerator
import org.webrtc.CameraVideoCapturer
import org.webrtc.DataChannel
import org.webrtc.DefaultVideoDecoderFactory
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpParameters
import org.webrtc.RtpReceiver
import org.webrtc.RtpSender
import org.webrtc.RtpTransceiver
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceTextureHelper
import org.webrtc.VideoSource
import org.webrtc.VideoTrack
import org.webrtc.audio.JavaAudioDeviceModule

interface WebRtcCallListener {
  fun onLocalSdpOffer(sdp: String)
  fun onLocalSdpAnswer(sdp: String)
  fun onLocalIceCandidate(sdpMid: String?, sdpMLineIndex: Int, candidate: String)
  fun onIceConnectionStateChanged(state: String)
  fun onAudioInterruption(interrupted: Boolean)
  fun onWebRtcError(message: String)
}

class WebRtcCallManager(
    private val context: Context,
    private val listener: WebRtcCallListener,
) {

  companion object {
    private const val VIDEO_WIDTH = 1280
    private const val VIDEO_HEIGHT = 720
    private const val VIDEO_FPS = 60
    private const val VIDEO_MAX_BITRATE_BPS = 4_000_000
    private val factoryInitialized = AtomicBoolean(false)

    private fun ensureFactoryInitialized(context: Context) {
      if (factoryInitialized.compareAndSet(false, true)) {
        val initOptions =
            PeerConnectionFactory.InitializationOptions.builder(context.applicationContext)
                .setEnableInternalTracer(false)
                .createInitializationOptions()
        PeerConnectionFactory.initialize(initOptions)
      }
    }
  }

  private val executor = Executors.newSingleThreadExecutor()
  private val audioManager =
      context.applicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager

  private var peerConnectionFactory: PeerConnectionFactory? = null
  private var peerConnection: PeerConnection? = null
  private var audioSource: AudioSource? = null
  private var localAudioTrack: AudioTrack? = null
  private var videoSource: VideoSource? = null
  private var localVideoTrack: VideoTrack? = null
  private var videoCapturer: CameraVideoCapturer? = null
  private var surfaceTextureHelper: SurfaceTextureHelper? = null
  private var audioFocusRequest: AudioFocusRequest? = null
  private var previousAudioMode: Int = AudioManager.MODE_NORMAL

  private val pendingRemoteIceCandidates = mutableListOf<IceCandidate>()
  private var hasRemoteDescription = false
  private val isDisposed = AtomicBoolean(false)
  private var isCapturerRunning = false
  private var isAppBackgrounded = false

  @Volatile var isMuted: Boolean = false
    private set

  @Volatile var isCameraEnabled: Boolean = true
    private set

  @Volatile var isFrontCamera: Boolean = true
    private set

  @Volatile var isSpeakerOn: Boolean = true
    private set

  private val audioFocusChangeListener =
      AudioManager.OnAudioFocusChangeListener { focusChange ->
        when (focusChange) {
          AudioManager.AUDIOFOCUS_LOSS,
          AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
            localAudioTrack?.setEnabled(false)
            listener.onAudioInterruption(true)
          }
          AudioManager.AUDIOFOCUS_GAIN -> {
            if (!isMuted) {
              localAudioTrack?.setEnabled(true)
            }
            listener.onAudioInterruption(false)
          }
        }
      }

  fun startSession(isOfferer: Boolean, onReady: () -> Unit) {
    executor.execute {
      if (isDisposed.get()) return@execute
      try {
        setupAudio()
        initializeFactoryAndMedia()
        createPeerConnection()
        onReady()
        if (isOfferer) {
          createOfferInternal()
        }
      } catch (e: Exception) {
        listener.onWebRtcError(e.message ?: "Failed to initialize WebRTC session")
      }
    }
  }

  private fun setupAudio() {
    previousAudioMode = audioManager.mode
    audioManager.mode = AudioManager.MODE_IN_COMMUNICATION

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val attrs =
          AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
              .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
              .build()
      val req =
          AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
              .setAudioAttributes(attrs)
              .setOnAudioFocusChangeListener(audioFocusChangeListener)
              .build()
      audioFocusRequest = req
      audioManager.requestAudioFocus(req)
    } else {
      @Suppress("DEPRECATION")
      audioManager.requestAudioFocus(
          audioFocusChangeListener,
          AudioManager.STREAM_VOICE_CALL,
          AudioManager.AUDIOFOCUS_GAIN_TRANSIENT,
      )
    }
    applySpeakerphone(true)
  }

  private fun applySpeakerphone(enabled: Boolean) {
    isSpeakerOn = enabled
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      if (enabled) {
        val speaker =
            audioManager.availableCommunicationDevices.firstOrNull {
              it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER
            }
        if (speaker != null) {
          audioManager.setCommunicationDevice(speaker)
        }
      } else {
        audioManager.clearCommunicationDevice()
      }
    } else {
      @Suppress("DEPRECATION")
      audioManager.isSpeakerphoneOn = enabled
    }
  }

  private fun initializeFactoryAndMedia() {
    ensureFactoryInitialized(context)
    val eglContext = PeerVideoSurfaceRegistry.getEglContext()

    val audioDeviceModule =
        JavaAudioDeviceModule.builder(context.applicationContext)
            .setUseHardwareAcousticEchoCanceler(true)
            .setUseHardwareNoiseSuppressor(true)
            .createAudioDeviceModule()

    val factory =
        PeerConnectionFactory.builder()
            .setAudioDeviceModule(audioDeviceModule)
            .setVideoEncoderFactory(DefaultVideoEncoderFactory(eglContext, true, true))
            .setVideoDecoderFactory(DefaultVideoDecoderFactory(eglContext))
            .createPeerConnectionFactory()
    audioDeviceModule.release()
    peerConnectionFactory = factory

    val audioConstraints =
        MediaConstraints().apply {
          mandatory.add(MediaConstraints.KeyValuePair("googEchoCancellation", "true"))
          mandatory.add(MediaConstraints.KeyValuePair("googNoiseSuppression", "true"))
          mandatory.add(MediaConstraints.KeyValuePair("googAutoGainControl", "true"))
        }
    val aSource = factory.createAudioSource(audioConstraints)
    audioSource = aSource
    val aTrack = factory.createAudioTrack("local_audio_track", aSource)
    aTrack.setEnabled(!isMuted)
    localAudioTrack = aTrack

    val capturer = createCameraCapturer()
    videoCapturer = capturer
    if (capturer != null) {
      val texHelper = SurfaceTextureHelper.create("WebRtcCaptureThread", eglContext)
      surfaceTextureHelper = texHelper
      val vSource = factory.createVideoSource(capturer.isScreencast)
      videoSource = vSource
      capturer.initialize(texHelper, context.applicationContext, vSource.capturerObserver)
      try {
        capturer.startCapture(VIDEO_WIDTH, VIDEO_HEIGHT, VIDEO_FPS)
        isCapturerRunning = true
      } catch (e: Exception) {
        listener.onWebRtcError("Unable to start camera capture: ${e.message}")
      }
      val vTrack = factory.createVideoTrack("local_video_track", vSource)
      vTrack.setEnabled(isCameraEnabled)
      localVideoTrack = vTrack
      PeerVideoSurfaceRegistry.setLocalVideoTrack(vTrack)
    } else {
      listener.onWebRtcError("No camera device available on this Android device")
    }
  }

  private fun createCameraCapturer(): CameraVideoCapturer? {
    val enumerator: CameraEnumerator =
        if (Camera2Enumerator.isSupported(context)) {
          Camera2Enumerator(context)
        } else {
          Camera1Enumerator(true)
        }
    val deviceNames = enumerator.deviceNames
    for (name in deviceNames) {
      if (enumerator.isFrontFacing(name)) {
        val capturer = enumerator.createCapturer(name, null)
        if (capturer != null) {
          isFrontCamera = true
          return capturer
        }
      }
    }
    for (name in deviceNames) {
      if (!enumerator.isFrontFacing(name)) {
        val capturer = enumerator.createCapturer(name, null)
        if (capturer != null) {
          isFrontCamera = false
          return capturer
        }
      }
    }
    return null
  }

  private fun createPeerConnection() {
    val factory = peerConnectionFactory ?: return
    // Pure local network P2P: empty ICE server list (host candidates only, no STUN/TURN)
    val rtcConfig =
        PeerConnection.RTCConfiguration(emptyList()).apply {
          sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
          continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
        }

    val observer =
        object : PeerConnection.Observer {
          override fun onSignalingChange(newState: PeerConnection.SignalingState) {}

          override fun onIceConnectionChange(newState: PeerConnection.IceConnectionState) {
            listener.onIceConnectionStateChanged(newState.name)
          }

          override fun onIceConnectionReceivingChange(receiving: Boolean) {}

          override fun onIceGatheringChange(newState: PeerConnection.IceGatheringState) {}

          override fun onIceCandidate(candidate: IceCandidate) {
            listener.onLocalIceCandidate(
                candidate.sdpMid,
                candidate.sdpMLineIndex,
                candidate.sdp,
            )
          }

          override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>) {}

          override fun onAddStream(stream: MediaStream) {
            val remoteTrack = stream.videoTracks.firstOrNull()
            if (remoteTrack != null) {
              PeerVideoSurfaceRegistry.setRemoteVideoTrack(remoteTrack)
            }
          }

          override fun onRemoveStream(stream: MediaStream) {
            PeerVideoSurfaceRegistry.setRemoteVideoTrack(null)
          }

          override fun onDataChannel(channel: DataChannel) {}

          override fun onRenegotiationNeeded() {}

          override fun onAddTrack(receiver: RtpReceiver, mediaStreams: Array<out MediaStream>) {
            val track = receiver.track()
            if (track is VideoTrack) {
              PeerVideoSurfaceRegistry.setRemoteVideoTrack(track)
            }
          }

          override fun onTrack(transceiver: RtpTransceiver) {
            val track = transceiver.receiver.track()
            if (track is VideoTrack) {
              PeerVideoSurfaceRegistry.setRemoteVideoTrack(track)
            }
          }
        }

    val pc = factory.createPeerConnection(rtcConfig, observer)
    if (pc == null) {
      listener.onWebRtcError("Failed to create PeerConnection")
      return
    }
    peerConnection = pc

    val streamIds = listOf("local_p2p_stream")
    localAudioTrack?.let { pc.addTrack(it, streamIds) }
    localVideoTrack?.let { track ->
      val videoSender = pc.addTrack(track, streamIds)
      configureVideoSenderParameters(videoSender)
    }
  }

  private fun configureVideoSenderParameters(sender: RtpSender?) {
    if (sender == null) return
    val parameters = sender.parameters ?: return
    var updated = false
    for (encoding in parameters.encodings) {
      if (encoding.maxFramerate != VIDEO_FPS) {
        encoding.maxFramerate = VIDEO_FPS
        updated = true
      }
      val currentMaxBitrate = encoding.maxBitrateBps
      if (currentMaxBitrate == null || currentMaxBitrate < VIDEO_MAX_BITRATE_BPS) {
        encoding.maxBitrateBps = VIDEO_MAX_BITRATE_BPS
        updated = true
      }
    }
    if (parameters.degradationPreference != RtpParameters.DegradationPreference.MAINTAIN_FRAMERATE) {
      parameters.degradationPreference = RtpParameters.DegradationPreference.MAINTAIN_FRAMERATE
      updated = true
    }
    if (updated) {
      sender.parameters = parameters
    }
  }

  private fun createOfferInternal() {
    val pc = peerConnection ?: return
    val constraints =
        MediaConstraints().apply {
          mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveAudio", "true"))
          mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveVideo", "true"))
        }
    pc.createOffer(
        object : SimpleSdpObserver() {
          override fun onCreateSuccess(sdp: SessionDescription) {
            pc.setLocalDescription(
                object : SimpleSdpObserver() {
                  override fun onSetSuccess() {
                    listener.onLocalSdpOffer(sdp.description)
                  }

                  override fun onSetFailure(error: String) {
                    listener.onWebRtcError("Failed to set local SDP offer: $error")
                  }
                },
                sdp,
            )
          }

          override fun onCreateFailure(error: String) {
            listener.onWebRtcError("Failed to create SDP offer: $error")
          }
        },
        constraints,
    )
  }

  fun handleRemoteOffer(sdpString: String) {
    executor.execute {
      if (isDisposed.get()) return@execute
      val pc = peerConnection ?: return@execute
      val sdp = SessionDescription(SessionDescription.Type.OFFER, sdpString)
      pc.setRemoteDescription(
          object : SimpleSdpObserver() {
            override fun onSetSuccess() {
              hasRemoteDescription = true
              flushPendingIceCandidates()
              createAnswerInternal()
            }

            override fun onSetFailure(error: String) {
              listener.onWebRtcError("Failed to set remote SDP offer: $error")
            }
          },
          sdp,
      )
    }
  }

  private fun createAnswerInternal() {
    val pc = peerConnection ?: return
    val constraints =
        MediaConstraints().apply {
          mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveAudio", "true"))
          mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveVideo", "true"))
        }
    pc.createAnswer(
        object : SimpleSdpObserver() {
          override fun onCreateSuccess(sdp: SessionDescription) {
            pc.setLocalDescription(
                object : SimpleSdpObserver() {
                  override fun onSetSuccess() {
                    listener.onLocalSdpAnswer(sdp.description)
                  }

                  override fun onSetFailure(error: String) {
                    listener.onWebRtcError("Failed to set local SDP answer: $error")
                  }
                },
                sdp,
            )
          }

          override fun onCreateFailure(error: String) {
            listener.onWebRtcError("Failed to create SDP answer: $error")
          }
        },
        constraints,
    )
  }

  fun handleRemoteAnswer(sdpString: String) {
    executor.execute {
      if (isDisposed.get()) return@execute
      val pc = peerConnection ?: return@execute
      val sdp = SessionDescription(SessionDescription.Type.ANSWER, sdpString)
      pc.setRemoteDescription(
          object : SimpleSdpObserver() {
            override fun onSetSuccess() {
              hasRemoteDescription = true
              flushPendingIceCandidates()
            }

            override fun onSetFailure(error: String) {
              listener.onWebRtcError("Failed to set remote SDP answer: $error")
            }
          },
          sdp,
      )
    }
  }

  fun addRemoteIceCandidate(sdpMid: String?, sdpMLineIndex: Int, candidateStr: String) {
    executor.execute {
      if (isDisposed.get()) return@execute
      val candidate = IceCandidate(sdpMid, sdpMLineIndex, candidateStr)
      if (!hasRemoteDescription) {
        pendingRemoteIceCandidates.add(candidate)
      } else {
        peerConnection?.addIceCandidate(candidate)
      }
    }
  }

  private fun flushPendingIceCandidates() {
    val pc = peerConnection ?: return
    if (pendingRemoteIceCandidates.isEmpty()) return
    for (candidate in pendingRemoteIceCandidates) {
      pc.addIceCandidate(candidate)
    }
    pendingRemoteIceCandidates.clear()
  }

  fun toggleMicrophone(onResult: (Boolean) -> Unit) {
    executor.execute {
      if (isDisposed.get()) {
        onResult(isMuted)
        return@execute
      }
      isMuted = !isMuted
      localAudioTrack?.setEnabled(!isMuted)
      onResult(isMuted)
    }
  }

  fun toggleCamera(onResult: (Boolean) -> Unit) {
    executor.execute {
      if (isDisposed.get()) {
        onResult(isCameraEnabled)
        return@execute
      }
      isCameraEnabled = !isCameraEnabled
      localVideoTrack?.setEnabled(isCameraEnabled)
      onResult(isCameraEnabled)
    }
  }

  fun switchCamera(onResult: (Boolean) -> Unit, onError: (String) -> Unit) {
    executor.execute {
      val capturer = videoCapturer
      if (isDisposed.get() || capturer == null) {
        onError("Camera capturer not active")
        return@execute
      }
      capturer.switchCamera(
          object : CameraVideoCapturer.CameraSwitchHandler {
            override fun onCameraSwitchDone(isFront: Boolean) {
              isFrontCamera = isFront
              onResult(isFront)
            }

            override fun onCameraSwitchError(errorDescription: String) {
              onError(errorDescription)
            }
          },
      )
    }
  }

  fun toggleSpeakerphone(onResult: (Boolean) -> Unit) {
    executor.execute {
      applySpeakerphone(!isSpeakerOn)
      onResult(isSpeakerOn)
    }
  }

  fun handleAppBackgrounded(backgrounded: Boolean) {
    executor.execute {
      if (isDisposed.get()) return@execute
      isAppBackgrounded = backgrounded
      val capturer = videoCapturer ?: return@execute
      if (backgrounded && isCapturerRunning) {
        try {
          capturer.stopCapture()
          isCapturerRunning = false
        } catch (_: Exception) {}
      } else if (!backgrounded && !isCapturerRunning && isCameraEnabled) {
        try {
          capturer.startCapture(VIDEO_WIDTH, VIDEO_HEIGHT, VIDEO_FPS)
          isCapturerRunning = true
        } catch (_: Exception) {}
      }
    }
  }

  fun dispose(onComplete: (() -> Unit)? = null) {
    if (!isDisposed.compareAndSet(false, true)) {
      onComplete?.invoke()
      return
    }
    executor.execute {
      try {
        PeerVideoSurfaceRegistry.clearTracks()
        pendingRemoteIceCandidates.clear()

        if (isCapturerRunning) {
          try {
            videoCapturer?.stopCapture()
          } catch (_: Exception) {}
          isCapturerRunning = false
        }
        try {
          videoCapturer?.dispose()
        } catch (_: Exception) {}
        videoCapturer = null

        try {
          surfaceTextureHelper?.dispose()
        } catch (_: Exception) {}
        surfaceTextureHelper = null

        try {
          localVideoTrack?.dispose()
        } catch (_: Exception) {}
        localVideoTrack = null

        try {
          videoSource?.dispose()
        } catch (_: Exception) {}
        videoSource = null

        try {
          localAudioTrack?.dispose()
        } catch (_: Exception) {}
        localAudioTrack = null

        try {
          audioSource?.dispose()
        } catch (_: Exception) {}
        audioSource = null

        try {
          peerConnection?.close()
          peerConnection?.dispose()
        } catch (_: Exception) {}
        peerConnection = null

        try {
          peerConnectionFactory?.dispose()
        } catch (_: Exception) {}
        peerConnectionFactory = null

        restoreAudio()
      } finally {
        executor.shutdown()
        onComplete?.invoke()
      }
    }
  }

  private fun restoreAudio() {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        audioManager.clearCommunicationDevice()
      } else {
        @Suppress("DEPRECATION")
        audioManager.isSpeakerphoneOn = false
      }
      audioManager.mode = previousAudioMode
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        audioFocusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
      } else {
        @Suppress("DEPRECATION")
        audioManager.abandonAudioFocus(audioFocusChangeListener)
      }
    } catch (_: Exception) {}
  }

  private open class SimpleSdpObserver : SdpObserver {
    override fun onCreateSuccess(sdp: SessionDescription) {}
    override fun onSetSuccess() {}
    override fun onCreateFailure(error: String) {}
    override fun onSetFailure(error: String) {}
  }
}
