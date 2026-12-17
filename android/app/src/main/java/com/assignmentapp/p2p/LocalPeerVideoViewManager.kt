package com.assignmentapp.p2p

import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.viewmanagers.LocalPeerVideoViewManagerDelegate
import com.facebook.react.viewmanagers.LocalPeerVideoViewManagerInterface

@ReactModule(name = LocalPeerVideoViewManager.REACT_CLASS)
class LocalPeerVideoViewManager :
    SimpleViewManager<LocalPeerVideoView>(),
    LocalPeerVideoViewManagerInterface<LocalPeerVideoView> {

  private val delegate: ViewManagerDelegate<LocalPeerVideoView> =
      LocalPeerVideoViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<LocalPeerVideoView> = delegate

  override fun getName(): String = REACT_CLASS

  override fun createViewInstance(reactContext: ThemedReactContext): LocalPeerVideoView =
      LocalPeerVideoView(reactContext)

  override fun onDropViewInstance(view: LocalPeerVideoView) {
    view.releaseRenderer()
    super.onDropViewInstance(view)
  }

  @ReactProp(name = "streamType")
  override fun setStreamType(view: LocalPeerVideoView, value: String?) {
    view.setStreamType(value)
  }

  @ReactProp(name = "mirror", defaultBoolean = false)
  override fun setMirror(view: LocalPeerVideoView, value: Boolean) {
    view.setMirror(value)
  }

  @ReactProp(name = "scalingType")
  override fun setScalingType(view: LocalPeerVideoView, value: String?) {
    view.setScalingType(value)
  }

  @ReactProp(name = "zOrderMediaOverlay", defaultBoolean = false)
  override fun setZOrderMediaOverlay(view: LocalPeerVideoView, value: Boolean) {
    view.setZOrderOverlay(value)
  }

  companion object {
    const val REACT_CLASS = "LocalPeerVideoView"
  }
}
