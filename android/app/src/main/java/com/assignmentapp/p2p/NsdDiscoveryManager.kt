package com.assignmentapp.p2p

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import java.nio.charset.StandardCharsets
import java.util.ArrayDeque
import java.util.concurrent.atomic.AtomicBoolean

data class DiscoveredHost(
    val serviceName: String,
    val deviceName: String,
    val ip: String,
    val port: Int,
    val roomId: String,
)

class NsdDiscoveryManager(context: Context) {

  companion object {
    const val SERVICE_TYPE = "_p2pcall._tcp."
    private const val SERVICE_PREFIX = "P2PCall-"
  }

  private val nsdManager = context.getSystemService(Context.NSD_SERVICE) as NsdManager

  private var registrationListener: NsdManager.RegistrationListener? = null
  private var discoveryListener: NsdManager.DiscoveryListener? = null
  private var registeredServiceName: String? = null

  private val isDiscovering = AtomicBoolean(false)
  private val isResolving = AtomicBoolean(false)
  private val resolveQueue = ArrayDeque<NsdServiceInfo>()
  private val queueLock = Any()

  fun registerService(
      port: Int,
      roomId: String,
      deviceName: String,
      onRegistered: (serviceName: String) -> Unit,
      onFailed: (errorMessage: String) -> Unit,
  ) {
    unregisterService()

    val desiredName = "$SERVICE_PREFIX$roomId".take(60)
    val serviceInfo =
        NsdServiceInfo().apply {
          serviceName = desiredName
          serviceType = SERVICE_TYPE
          setPort(port)
          setAttribute("roomId", roomId)
          setAttribute("deviceName", deviceName.take(40))
        }

    val listener =
        object : NsdManager.RegistrationListener {
          override fun onServiceRegistered(info: NsdServiceInfo) {
            registeredServiceName = info.serviceName
            onRegistered(info.serviceName)
          }

          override fun onRegistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
            registeredServiceName = null
            onFailed("NSD registration failed (code $errorCode)")
          }

          override fun onServiceUnregistered(arg0: NsdServiceInfo) {
            registeredServiceName = null
          }

          override fun onUnregistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
            registeredServiceName = null
          }
        }

    registrationListener = listener
    try {
      nsdManager.registerService(serviceInfo, NsdManager.PROTOCOL_DNS_SD, listener)
    } catch (e: Exception) {
      registrationListener = null
      onFailed(e.message ?: "Unable to start NSD registration")
    }
  }

  fun unregisterService() {
    val listener = registrationListener ?: return
    registrationListener = null
    registeredServiceName = null
    try {
      nsdManager.unregisterService(listener)
    } catch (_: Exception) {
      // Ignore if already unregistered
    }
  }

  fun startDiscovery(
      onPeerFound: (DiscoveredHost) -> Unit,
      onPeerLost: (serviceName: String) -> Unit,
      onError: (message: String) -> Unit,
  ) {
    stopDiscovery()
    if (!isDiscovering.compareAndSet(false, true)) return

    val listener =
        object : NsdManager.DiscoveryListener {
          override fun onDiscoveryStarted(regType: String) {}

          override fun onServiceFound(service: NsdServiceInfo) {
            if (!service.serviceType.contains("_p2pcall")) return
            if (registeredServiceName != null && service.serviceName == registeredServiceName) {
              return
            }
            enqueueResolve(service, onPeerFound)
          }

          override fun onServiceLost(service: NsdServiceInfo) {
            onPeerLost(service.serviceName)
          }

          override fun onDiscoveryStopped(serviceType: String) {
            isDiscovering.set(false)
          }

          override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
            isDiscovering.set(false)
            onError("NSD discovery start failed (code $errorCode)")
          }

          override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) {
            isDiscovering.set(false)
          }
        }

    discoveryListener = listener
    try {
      nsdManager.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, listener)
    } catch (e: Exception) {
      isDiscovering.set(false)
      discoveryListener = null
      onError(e.message ?: "Unable to start NSD discovery")
    }
  }

  fun stopDiscovery() {
    synchronized(queueLock) {
      resolveQueue.clear()
      isResolving.set(false)
    }
    val listener = discoveryListener ?: return
    discoveryListener = null
    isDiscovering.set(false)
    try {
      nsdManager.stopServiceDiscovery(listener)
    } catch (_: Exception) {
      // Ignore if discovery already stopped
    }
  }

  private fun enqueueResolve(
      service: NsdServiceInfo,
      onPeerFound: (DiscoveredHost) -> Unit,
  ) {
    synchronized(queueLock) {
      resolveQueue.addLast(service)
    }
    processNextResolve(onPeerFound)
  }

  private fun processNextResolve(onPeerFound: (DiscoveredHost) -> Unit) {
    if (!isDiscovering.get()) return
    val nextService: NsdServiceInfo? =
        synchronized(queueLock) {
          if (isResolving.get() || resolveQueue.isEmpty()) {
            null
          } else {
            isResolving.set(true)
            resolveQueue.removeFirst()
          }
        }
    if (nextService == null) return

    try {
      @Suppress("DEPRECATION")
      nsdManager.resolveService(
          nextService,
          object : NsdManager.ResolveListener {
            override fun onResolveFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
              isResolving.set(false)
              processNextResolve(onPeerFound)
            }

            override fun onServiceResolved(serviceInfo: NsdServiceInfo) {
              isResolving.set(false)
              val ip = serviceInfo.host?.hostAddress
              if (!ip.isNullOrEmpty() && serviceInfo.port > 0) {
                val attrs = serviceInfo.attributes
                val roomId =
                    attrs["roomId"]?.toString(StandardCharsets.UTF_8)
                        ?: serviceInfo.serviceName.removePrefix(SERVICE_PREFIX)
                val deviceName =
                    attrs["deviceName"]?.toString(StandardCharsets.UTF_8)
                        ?: "Host ($ip)"
                onPeerFound(
                    DiscoveredHost(
                        serviceName = serviceInfo.serviceName,
                        deviceName = deviceName,
                        ip = ip,
                        port = serviceInfo.port,
                        roomId = roomId,
                    ),
                )
              }
              processNextResolve(onPeerFound)
            }
          },
      )
    } catch (_: Exception) {
      isResolving.set(false)
      processNextResolve(onPeerFound)
    }
  }
}
