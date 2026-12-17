package com.assignmentapp.p2p

import android.os.Handler
import android.os.Looper
import java.util.concurrent.CopyOnWriteArraySet
import org.webrtc.EglBase
import org.webrtc.VideoTrack

object PeerVideoSurfaceRegistry {

  private val mainHandler = Handler(Looper.getMainLooper())
  private val lock = Any()

  @Volatile private var sharedEglBase: EglBase? = null
  @Volatile private var localVideoTrack: VideoTrack? = null
  @Volatile private var remoteVideoTrack: VideoTrack? = null

  private val views = CopyOnWriteArraySet<LocalPeerVideoView>()

  fun getEglContext(): EglBase.Context {
    synchronized(lock) {
      if (sharedEglBase == null) {
        sharedEglBase = EglBase.create()
      }
      return sharedEglBase!!.eglBaseContext
    }
  }

  fun registerView(view: LocalPeerVideoView) {
    views.add(view)
    val track = getTrackForType(view.getStreamType())
    mainHandler.post { view.attachTrack(track) }
  }

  fun unregisterView(view: LocalPeerVideoView) {
    views.remove(view)
  }

  fun getTrackForType(streamType: String): VideoTrack? =
      if (streamType == "local") localVideoTrack else remoteVideoTrack

  fun setLocalVideoTrack(track: VideoTrack?) {
    localVideoTrack = track
    notifyViewsForType("local", track)
  }

  fun setRemoteVideoTrack(track: VideoTrack?) {
    remoteVideoTrack = track
    notifyViewsForType("remote", track)
  }

  fun clearTracks() {
    localVideoTrack = null
    remoteVideoTrack = null
    mainHandler.post {
      for (view in views) {
        view.attachTrack(null)
      }
    }
  }

  private fun notifyViewsForType(streamType: String, track: VideoTrack?) {
    mainHandler.post {
      for (view in views) {
        if (view.getStreamType() == streamType) {
          view.attachTrack(track)
        }
      }
    }
  }
}
