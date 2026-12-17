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

## 5. Connection Handling

- **Local Discovery & Manual Fallback (`NsdDiscoveryManager`)**: Host registers `_p2pcall._tcp.` (`P2PCall-<roomId>`). Client discovers peers and resolves them sequentially via `resolveQueue`, with manual Host IP, port, and Room ID entry as a direct fallback.
- **Room Validation & Single-Peer Guard (`LocalSignalingServer`)**: Host validates `roomId` (case-insensitive; close code `4001` on mismatch) during the `join` handshake and rejects concurrent second clients (close code `4002`).
- **WebSocket Heartbeat & Auto-Reconnect (`LocalSignalingClient`, `LocalPeerCallModule`)**: Both WebSocket endpoints run a 10-second heartbeat (`connectionLostTimeout = 10`). On unexpected Client disconnects, `scheduleAutoReconnect` attempts up to 3 bounded retries (`2s`, `4s`, `6s` backoff) when local networking is up, alongside a manual `reconnectToHost` trigger.
- **Network Monitoring (`NetworkMonitor`)**: Tracks `TRANSPORT_WIFI` and `TRANSPORT_ETHERNET` via `ConnectivityManager.NetworkCallback` (without requiring internet validation). Dropping local connectivity tears down active calls; regaining connectivity triggers a Client reconnect if previously disconnected unexpectedly.
- **Local P2P Media & ICE States (`WebRtcCallManager`)**: Uses `RTCConfiguration` with an empty `iceServers` list (`host` candidates only), `UNIFIED_PLAN`, and `GATHER_CONTINUALLY`. ICE transitions map `CONNECTED`/`COMPLETED` → `active`, `DISCONNECTED` → `reconnecting`, and `FAILED` → call teardown.

---

## 6. Lifecycle Management

- **App Foreground / Background (`useAppLifecycle`, `LifecycleEventListener`)**: Transitions to background/inactive call `WebRtcCallManager.handleAppBackgrounded(true)` to stop `CameraVideoCapturer` cleanly; returning to foreground restarts capture (`1280×720` @ `60 fps` when camera is enabled) and refreshes permissions and local IP.
- **Permissions & Audio Focus (`usePermissions`, `WebRtcCallManager`)**: Handles `CAMERA` and `RECORD_AUDIO` denials, opens Android Settings on permanent denial, and re-checks on app resume. `setupAudio` sets `MODE_IN_COMMUNICATION`, requests transient voice-communication focus (`AUDIOFOCUS_GAIN_TRANSIENT`), mutes `localAudioTrack` and emits `AUDIO_INTERRUPTED` on focus loss, and restores mic state on `AUDIOFOCUS_GAIN` (if not user-muted).
- **Deterministic Cleanup & Listeners (`usePeerCallEvents`, `useGlobalService`, `LocalPeerCallModule`)**: Registers all 9 native `EventEmitter` subscriptions once and removes them on unmount. Android `BackHandler` ends active calls, declines incoming calls, or cleans up resources when exiting lobbies. Ending a call or destroying the host activity (`onHostDestroy` / `invalidate`) idempotently clears `PeerVideoSurfaceRegistry`, disposes camera/WebRTC resources, restores `AudioManager`, unregisters NSD, closes WebSockets, and stops `NetworkMonitor`.

---

## 7. Known Limitations

1. **Same Local Subnet Only (No STUN / TURN)**: `RTCConfiguration` uses an empty `iceServers` list (`host` ICE candidates only). Both devices must be on the same local Wi-Fi or hotspot subnet without router AP/client isolation.
2. **Android NSD / mDNS on Hotspots & Some Routers**: Some Android OEMs, mobile hotspots, or enterprise/public Wi-Fi routers restrict multicast mDNS packets required by `NsdManager`. Manual **Host IP + Port + Room ID** entry in `ClientDiscoveryScreen` serves as the fallback.
3. **Unencrypted Local Signaling & 1:1 Calls Only**: Signaling runs over plain `ws://` on the local network (WebRTC media remains DTLS/SRTP encrypted), and `LocalSignalingServer` permits one active peer per room.
4. **Background Camera Pause & Mid-Call Disconnects**: Per Android OS restrictions, local camera capture pauses when backgrounded. Dropping the signaling WebSocket or Wi-Fi mid-call ends the active WebRTC session rather than keeping media alive across reconnects.
5. **Android Only & Device-Dependent 60 fps**: Native P2P/WebRTC modules are implemented for Android only. Video capture targets `1280×720` @ `60 fps` (`VIDEO_FPS = 60` in `WebRtcCallManager.kt`), falling back to the closest supported Camera2 frame rate range (typically `30 fps`) on hardware that does not expose a 60 fps AE range.
