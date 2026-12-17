package com.assignmentapp.p2p

import android.content.Context
import android.graphics.Color
import android.view.Gravity
import android.widget.FrameLayout
import org.webrtc.RendererCommon
import org.webrtc.SurfaceViewRenderer
import org.webrtc.VideoTrack

class LocalPeerVideoView(context: Context) : FrameLayout(context) {

  private val surfaceViewRenderer = SurfaceViewRenderer(context)
  private var isInitialized = false
  private var isReleased = false
  private var streamType: String = "remote"
  private var attachedTrack: VideoTrack? = null

  init {
    setBackgroundColor(Color.BLACK)
    keepScreenOn = true
    val lp = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT, Gravity.CENTER)
    addView(surfaceViewRenderer, lp)
    ensureInitialized()
    PeerVideoSurfaceRegistry.registerView(this)
  }

  private fun ensureInitialized() {
    if (isInitialized || isReleased) return
    surfaceViewRenderer.init(PeerVideoSurfaceRegistry.getEglContext(), null)
    surfaceViewRenderer.setEnableHardwareScaler(true)
    surfaceViewRenderer.setScalingType(RendererCommon.ScalingType.SCALE_ASPECT_FILL)
    isInitialized = true
  }

  fun getStreamType(): String = streamType

  fun setStreamType(type: String?) {
    val normalized = if (type == "local") "local" else "remote"
    if (normalized == streamType) return
    streamType = normalized
    attachTrack(PeerVideoSurfaceRegistry.getTrackForType(streamType))
  }

  fun setMirror(mirror: Boolean) {
    surfaceViewRenderer.setMirror(mirror)
  }

  fun setScalingType(scaling: String?) {
    val type =
        if (scaling == "fit") {
          RendererCommon.ScalingType.SCALE_ASPECT_FIT
        } else {
          RendererCommon.ScalingType.SCALE_ASPECT_FILL
        }
    surfaceViewRenderer.setScalingType(type)
  }

  fun setZOrderOverlay(overlay: Boolean) {
    surfaceViewRenderer.setZOrderMediaOverlay(overlay)
  }

  fun attachTrack(newTrack: VideoTrack?) {
    if (isReleased) return
    if (attachedTrack === newTrack) return

    attachedTrack?.let { oldTrack ->
      try {
        oldTrack.removeSink(surfaceViewRenderer)
      } catch (_: Exception) {
        // Track might already be disposed
      }
    }

    attachedTrack = newTrack
    if (newTrack != null) {
      ensureInitialized()
      try {
        newTrack.addSink(surfaceViewRenderer)
      } catch (_: Exception) {
        attachedTrack = null
      }
    } else if (isInitialized) {
      surfaceViewRenderer.clearImage()
    }
  }

  fun releaseRenderer() {
    if (isReleased) return
    isReleased = true
    PeerVideoSurfaceRegistry.unregisterView(this)
    attachedTrack?.let { track ->
      try {
        track.removeSink(surfaceViewRenderer)
      } catch (_: Exception) {}
    }
    attachedTrack = null
    if (isInitialized) {
      try {
        surfaceViewRenderer.clearImage()
        surfaceViewRenderer.release()
      } catch (_: Exception) {}
      isInitialized = false
    }
  }
}
