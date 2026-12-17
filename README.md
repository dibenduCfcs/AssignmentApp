# Local Peer-to-Peer Video Calling Application (Android Only)

A local-network, serverless peer-to-peer (P2P) video and audio calling application built with **React Native (TypeScript, New Architecture TurboModules & Fabric)** and **Native Android (Kotlin, WebRTC, Android NSD, local WebSocket signaling)**.

Both devices communicate directly over the same local Wi-Fi network or mobile hotspot without Firebase, Supabase, STUN/TURN servers, or any external cloud backend.

---

## 1. Folder Structure

```text
AssignmentApp/
├── App.tsx                                    # Entry point delegating to src/AppRoot
├── src/
│   ├── AppRoot.tsx                            # Root screen renderer
│   ├── global.service.ts                      # Global state, lifecycle, back handling, and native events
│   ├── specs/
│   │   ├── NativeLocalPeerCall.ts             # TurboModule Codegen spec (methods + EventEmitters)
│   │   └── LocalPeerVideoViewNativeComponent.ts # Fabric Native UI component spec
│   ├── native/
│   │   ├── PeerCallBridge.ts                  # Typed wrapper over NativeLocalPeerCall TurboModule
│   │   └── PeerVideoView.tsx                  # React wrapper for native SurfaceViewRenderer
│   ├── screens/                               # Every screen uses index.tsx + styles.tsx + *.service.ts
│   │   ├── ModeSelectionScreen/
│   │   ├── HostLobbyScreen/
│   │   ├── ClientDiscoveryScreen/
│   │   ├── IncomingCallScreen/
│   │   └── VideoCallScreen/
│   ├── components/                            # Reusable UI components (CallControlBar, PeerCard, etc.)
│   ├── hooks/                                 # usePermissions, useAppLifecycle, usePeerCallEvents
│   ├── utils/                                 # permissions, roomId, validators, formatters, constants
│   ├── theme/                                 # colors, spacing, radii, typography tokens
│   └── types/                                 # Shared TypeScript interfaces
└── android/app/src/main/java/com/assignmentapp/
    ├── MainApplication.kt                     # Registers LocalPeerCallPackage
    └── p2p/
        ├── LocalPeerCallPackage.kt            # BaseReactPackage (TurboModule + ViewManager)
        ├── LocalPeerCallModule.kt             # TurboModule implementation & state machine
        ├── SignalingProtocol.kt               # JSON signaling message constructors
        ├── LocalSignalingServer.kt            # Host WebSocket signaling server (Java-WebSocket)
        ├── LocalSignalingClient.kt            # Client WebSocket signaling client (Java-WebSocket)
        ├── NsdDiscoveryManager.kt             # Android NsdManager service registration & discovery
        ├── LocalNetworkHelper.kt              # Local Wi-Fi/Hotspot IPv4 lookup & NetworkCallback
        ├── WebRtcCallManager.kt               # WebRTC PeerConnection, Camera2 capturer, AudioFocus
        ├── PeerVideoSurfaceRegistry.kt        # Shared EglBase & VideoTrack binding registry
        ├── LocalPeerVideoView.kt              # Native SurfaceViewRenderer container
        └── LocalPeerVideoViewManager.kt       # Fabric ViewManager for LocalPeerVideoView
```

---

## 2. Architecture & Signaling Flow

### High-Level Architecture

```text
+-------------------------------------------------------------------+
|                     React Native (TypeScript)                     |
|  Screens (index.tsx + styles.tsx + *.service.ts)                  |
|         |                                        ^                |
|         v TurboModule Calls                      | Typed Events   |
|  PeerCallBridge (NativeLocalPeerCall)      PeerVideoView (Fabric) |
+-------------------------------------------------------------------+
          | JSI / Codegen                          | ViewManager
+-------------------------------------------------------------------+
|                     Native Android (Kotlin)                       |
|  LocalPeerCallModule                                              |
|   ├── LocalSignalingServer / Client (WebSocket over Local TCP)    |
|   ├── NsdDiscoveryManager (Android NsdManager _p2pcall._tcp)      |
|   ├── LocalNetworkHelper & NetworkMonitor (ConnectivityManager)   |
|   └── WebRtcCallManager (PeerConnection + Camera2 + AudioManager) |
|         └── PeerVideoSurfaceRegistry <---> LocalPeerVideoView     |
+-------------------------------------------------------------------+
```

### Signaling & Media Sequence

```mermaid
sequenceDiagram
    participant Host as Device A (Host)
    participant NSD as Android NSD (mDNS)
    participant Client as Device B (Client)

    Host->>Host: startLocalServer(port, roomId)
    Host->>NSD: Register _p2pcall._tcp (roomId, port, name)
    Client->>NSD: Discover _p2pcall._tcp
    NSD-->>Client: Resolved Host IP, Port, Room ID
    Client->>Host: WebSocket Connect + {type: "join", roomId, deviceName}
    Host-->>Client: {type: "join_ack", accepted: true}

    Client->>Host: {type: "call_request", callerName, roomId}
    Host->>Host: Show IncomingCallScreen
    Host-->>Client: {type: "call_accepted", hostName}

    Client->>Client: Create WebRTC PeerConnection (iceServers = [])
    Client->>Host: {type: "sdp_offer", sdp}
    Host->>Host: Create WebRTC PeerConnection + Answer
    Host-->>Client: {type: "sdp_answer", sdp}
    Client<<->>Host: Exchange {type: "ice_candidate"} (Host ICE only)

    Note over Host,Client: Direct P2P WebRTC Video & Audio Streams (No Cloud/STUN/TURN)

    Host<<->>Client: {type: "media_state", isMuted, isCameraEnabled}
    Host->>Client: {type: "call_ended", endedBy}
    Host->>Host: Dispose WebRTC, Camera2, AudioFocus
    Client->>Client: Dispose WebRTC, Camera2, AudioFocus
```

---

## 3. Dependencies Used

### JavaScript / React Native
- `react` (`19.3.0`) & `react-native` (`0.89.1`) — UI & New Architecture (TurboModules + Fabric)
- `react-native-safe-area-context` (`^5.5.2`) — Safe area insets

### Native Android (Kotlin / Gradle)
- `io.getstream:stream-webrtc-android:1.3.10` — Android WebRTC stack (`PeerConnectionFactory`, `Camera2Enumerator`, `JavaAudioDeviceModule`, `SurfaceViewRenderer`, `EglBase`)
- `org.java-websocket:Java-WebSocket:1.6.0` — Lightweight embedded `WebSocketServer` (Host) and `WebSocketClient` (Client) over local TCP
- Android SDK `NsdManager`, `ConnectivityManager`, `AudioManager` — Local service discovery, network monitoring, and voice communication audio routing

---

## 4. Setup & Running Instructions (Android)

### Prerequisites
- Node.js `>= 22.11.0`
- JDK 17
- Android SDK (API 35/36/37) & two physical Android devices (`minSdk 24`) connected on the **same Wi-Fi network or mobile hotspot**

### Install & Run
```sh
npm install
npm start
```
In another terminal:
```sh
npm run android
```

### Build Test APK
```sh
cd android
./gradlew assembleDebug
```
The generated APK will be at:
`android/app/build/outputs/apk/debug/app-debug.apk`

---

## 5. Connection Handling & Lifecycle Management

- **Room Validation & Single-Peer Guard**: Host validates `roomId` on the `join` handshake and rejects mismatched Room IDs or concurrent second clients.
- **Unexpected Disconnections & Reconnection**: Both WebSocket endpoints run a 10-second heartbeat (`connectionLostTimeout = 10`). On unexpected socket loss on the Client, `LocalPeerCallModule` automatically attempts up to 3 bounded reconnects (2s, 4s, 6s backoff) and exposes a manual **Reconnect** trigger.
- **Network Monitoring**: `NetworkMonitor` uses `ConnectivityManager.registerNetworkCallback` (without requiring internet validation, since local hotspots may have no internet) to tear down stalled calls on Wi-Fi drop and trigger reconnection when the local interface returns.
- **App Background / Foreground**: `useAppLifecycle` and `LifecycleEventListener` notify `WebRtcCallManager` to pause camera capture in the background and restart capture on foreground without leaking camera hardware.
- **Permissions & Audio Interruptions**: `usePermissions` handles `CAMERA` and `RECORD_AUDIO` denials, opens Android Settings on permanent denial, and re-checks on app resume. `WebRtcCallManager` requests `AudioFocusRequest` (`USAGE_VOICE_COMMUNICATION`) and automatically mutes mic capture on transient audio focus loss (e.g., incoming GSM call).
- **Resource & Listener Cleanup**: `usePeerCallEvents` registers all native `EventEmitter` subscriptions once and removes them on unmount. Ending a call or destroying the host activity idempotently disposes `CameraVideoCapturer`, `SurfaceTextureHelper`, `VideoSource`, `AudioSource`, `PeerConnection`, `AudioManager` focus/mode, `NsdManager`, and WebSocket sockets.

---

## 6. Known Limitations & Architectural Notes

1. **No STUN / TURN Servers (By Design)**: `RTCConfiguration` uses an empty `iceServers` list (`host` ICE candidates only). Both devices must be reachable on the same local subnet without router client-isolation (AP isolation).
2. **Android NSD / mDNS on Mobile Hotspots**: Some Android OEMs or public Wi-Fi routers restrict multicast mDNS packets required by `NsdManager`. Manual **Host IP + Port + Room ID** entry is built into `ClientDiscoveryScreen` as a reliable fallback.
3. **Background Camera Restriction**: Per Android OS privacy rules, camera capture pauses when the app moves to the background and resumes when returning to the foreground.
4. **Android Only**: iOS native modules are intentionally omitted per assignment scope (`Android Only`).
