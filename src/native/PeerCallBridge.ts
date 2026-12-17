import type { EventSubscription } from 'react-native';
import NativeLocalPeerCall, {
  type CallStateEvent,
  type ConnectionStateEvent,
  type DiagnosticsSnapshot,
  type DiscoveredPeerEvent,
  type IncomingCallEvent,
  type MediaStateEvent,
  type NetworkStatusEvent,
  type PeerErrorEvent,
  type PeerLostEvent,
  type ServerInfo,
  type ServerStateEvent,
} from '../specs/NativeLocalPeerCall';

export type {
  CallStateEvent,
  ConnectionStateEvent,
  DiagnosticsSnapshot,
  DiscoveredPeerEvent,
  IncomingCallEvent,
  MediaStateEvent,
  NetworkStatusEvent,
  PeerErrorEvent,
  PeerLostEvent,
  ServerInfo,
  ServerStateEvent,
};

/**
 * Typed facade over the NativeLocalPeerCall TurboModule.
 * All screen service files route native calls through this module.
 */
export const PeerCallBridge = {
  getLocalIpAddress: (): Promise<string> =>
    NativeLocalPeerCall.getLocalIpAddress(),

  getDeviceName: (): Promise<string> => NativeLocalPeerCall.getDeviceName(),

  startLocalServer: (
    port: number,
    roomId: string,
    deviceName: string,
  ): Promise<ServerInfo> =>
    NativeLocalPeerCall.startLocalServer(port, roomId, deviceName),

  stopLocalServer: (): Promise<void> => NativeLocalPeerCall.stopLocalServer(),

  startDiscovery: (): Promise<void> => NativeLocalPeerCall.startDiscovery(),

  stopDiscovery: (): Promise<void> => NativeLocalPeerCall.stopDiscovery(),

  connectToHost: (
    ip: string,
    port: number,
    roomId: string,
    deviceName: string,
  ): Promise<void> =>
    NativeLocalPeerCall.connectToHost(ip, port, roomId, deviceName),

  disconnectFromHost: (): Promise<void> =>
    NativeLocalPeerCall.disconnectFromHost(),

  reconnectToHost: (): Promise<void> => NativeLocalPeerCall.reconnectToHost(),

  startVideoCall: (): Promise<void> => NativeLocalPeerCall.startVideoCall(),

  acceptCall: (): Promise<void> => NativeLocalPeerCall.acceptCall(),

  rejectCall: (reason: string): Promise<void> =>
    NativeLocalPeerCall.rejectCall(reason),

  switchCamera: (): Promise<boolean> => NativeLocalPeerCall.switchCamera(),

  toggleMicrophone: (): Promise<boolean> =>
    NativeLocalPeerCall.toggleMicrophone(),

  toggleCamera: (): Promise<boolean> => NativeLocalPeerCall.toggleCamera(),

  toggleSpeakerphone: (): Promise<boolean> =>
    NativeLocalPeerCall.toggleSpeakerphone(),

  endCall: (): Promise<void> => NativeLocalPeerCall.endCall(),

  handleAppStateChange: (state: string): Promise<void> =>
    NativeLocalPeerCall.handleAppStateChange(state),

  cleanupAllResources: (): Promise<void> =>
    NativeLocalPeerCall.cleanupAllResources(),

  getDiagnostics: (): Promise<DiagnosticsSnapshot> =>
    NativeLocalPeerCall.getDiagnostics(),

  events: {
    onServerStateChanged: (
      handler: (event: ServerStateEvent) => void,
    ): EventSubscription => NativeLocalPeerCall.onServerStateChanged(handler),

    onPeerDiscovered: (
      handler: (event: DiscoveredPeerEvent) => void,
    ): EventSubscription => NativeLocalPeerCall.onPeerDiscovered(handler),

    onPeerLost: (handler: (event: PeerLostEvent) => void): EventSubscription =>
      NativeLocalPeerCall.onPeerLost(handler),

    onConnectionStateChanged: (
      handler: (event: ConnectionStateEvent) => void,
    ): EventSubscription =>
      NativeLocalPeerCall.onConnectionStateChanged(handler),

    onCallStateChanged: (
      handler: (event: CallStateEvent) => void,
    ): EventSubscription => NativeLocalPeerCall.onCallStateChanged(handler),

    onIncomingCall: (
      handler: (event: IncomingCallEvent) => void,
    ): EventSubscription => NativeLocalPeerCall.onIncomingCall(handler),

    onRemoteMediaStateChanged: (
      handler: (event: MediaStateEvent) => void,
    ): EventSubscription =>
      NativeLocalPeerCall.onRemoteMediaStateChanged(handler),

    onNetworkStatusChanged: (
      handler: (event: NetworkStatusEvent) => void,
    ): EventSubscription => NativeLocalPeerCall.onNetworkStatusChanged(handler),

    onError: (handler: (event: PeerErrorEvent) => void): EventSubscription =>
      NativeLocalPeerCall.onError(handler),
  },
};

export default PeerCallBridge;
