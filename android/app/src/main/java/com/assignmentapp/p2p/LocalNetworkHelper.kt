package com.assignmentapp.p2p

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.Build
import java.net.Inet4Address
import java.net.NetworkInterface
import java.util.Collections
import java.util.concurrent.atomic.AtomicBoolean

object LocalNetworkHelper {

  fun getDeviceName(): String {
    val manufacturer = Build.MANUFACTURER?.trim().orEmpty()
    val model = Build.MODEL?.trim().orEmpty()
    return when {
      model.isEmpty() -> "Android Device"
      manufacturer.isEmpty() -> model
      model.lowercase().startsWith(manufacturer.lowercase()) -> model
      else -> "${manufacturer.replaceFirstChar { it.uppercase() }} $model"
    }
  }

  fun getLocalIpAddress(): String {
    try {
      val interfaces = Collections.list(NetworkInterface.getNetworkInterfaces())
      var fallbackIp: String? = null
      for (iface in interfaces) {
        if (!iface.isUp || iface.isLoopback || iface.isVirtual) continue
        val name = iface.name.lowercase()
        val addresses = Collections.list(iface.inetAddresses)
        for (addr in addresses) {
          if (addr is Inet4Address && !addr.isLoopbackAddress) {
            val hostAddress = addr.hostAddress ?: continue
            if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan")) {
              return hostAddress
            }
            if (addr.isSiteLocalAddress && fallbackIp == null) {
              fallbackIp = hostAddress
            }
          }
        }
      }
      return fallbackIp ?: "0.0.0.0"
    } catch (_: Exception) {
      return "0.0.0.0"
    }
  }

  fun isLocalWifiOrHotspotUp(context: Context): Boolean {
    if (getLocalIpAddress() != "0.0.0.0") {
      return true
    }
    val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
    val active = cm.activeNetwork ?: return false
    val caps = cm.getNetworkCapabilities(active) ?: return false
    return caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
        caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
  }
}

class NetworkMonitor(
    private val context: Context,
    private val onStatusChanged: (isConnected: Boolean, localIp: String, reason: String) -> Unit,
) {
  private val connectivityManager =
      context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
  private val isRegistered = AtomicBoolean(false)

  private val networkCallback =
      object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
          val ip = LocalNetworkHelper.getLocalIpAddress()
          onStatusChanged(ip != "0.0.0.0", ip, "Local network interface available")
        }

        override fun onLost(network: Network) {
          val ip = LocalNetworkHelper.getLocalIpAddress()
          val stillConnected = ip != "0.0.0.0"
          onStatusChanged(
              stillConnected,
              ip,
              if (stillConnected) "Primary network changed" else "Local Wi-Fi / hotspot disconnected",
          )
        }
      }

  fun start() {
    if (!isRegistered.compareAndSet(false, true)) return
    val cm = connectivityManager ?: return
    try {
      val request =
          NetworkRequest.Builder()
              .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
              .addTransportType(NetworkCapabilities.TRANSPORT_ETHERNET)
              .build()
      cm.registerNetworkCallback(request, networkCallback)
    } catch (_: Exception) {
      isRegistered.set(false)
    }
  }

  fun stop() {
    if (!isRegistered.compareAndSet(true, false)) return
    try {
      connectivityManager?.unregisterNetworkCallback(networkCallback)
    } catch (_: Exception) {
      // Ignore if already unregistered
    }
  }
}
