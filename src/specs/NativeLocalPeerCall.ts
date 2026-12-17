import type { CodegenTypes, TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export type ServerInfo = {
  ip: string;
  port: number;
  roomId: string;
  deviceName: string;
  isRunning: boolean;
  nsdServiceName: string;
};

export type DiagnosticsSnapshot = {
  mode: string;
  connectionState: string;
  callState: string;
  localIp: string;
  port: number;
  roomId: string;
  peerName: string;
  peerIp: string;
  isMuted: boolean;
  isCameraEnabled: boolean;
  isFrontCamera: boolean;
  isSpeakerOn: boolean;
  iceConnectionState: string;
  isNetworkAvailable: boolean;
};

export type ServerStateEvent = {
  status: string;
  ip: string;
  port: number;
  roomId: string;
  nsdRegistered: boolean;
  nsdServiceName: string;
  message: string;
};

export type DiscoveredPeerEvent = {
  serviceName: string;
  deviceName: string;
  ip: string;
  port: number;
  roomId: string;
};

export type PeerLostEvent = {
  serviceName: string;
};

export type ConnectionStateEvent = {
  state: string;
  peerName: string;
  peerIp: string;
  port: number;
  roomId: string;
  reason: string;
  reconnectAttempt: number;
};

export type CallStateEvent = {
  state: string;
  peerName: string;
  reason: string;
  iceState: string;
};

export type IncomingCallEvent = {
  callerName: string;
  callerIp: string;
  roomId: string;
};

export type MediaStateEvent = {
  isMuted: boolean;
  isCameraEnabled: boolean;
};

export type NetworkStatusEvent = {
  isConnected: boolean;
  localIp: string;
  reason: string;
};

export type PeerErrorEvent = {
  code: string;
  message: string;
  recoverable: boolean;
};

export interface Spec extends TurboModule {
  getLocalIpAddress(): Promise<string>;
  getDeviceName(): Promise<string>;
  startLocalServer(
    port: number,
    roomId: string,
    deviceName: string,
  ): Promise<ServerInfo>;
  stopLocalServer(): Promise<void>;
  startDiscovery(): Promise<void>;
  stopDiscovery(): Promise<void>;
  connectToHost(
    ip: string,
    port: number,
    roomId: string,
    deviceName: string,
  ): Promise<void>;
  disconnectFromHost(): Promise<void>;
  reconnectToHost(): Promise<void>;
  startVideoCall(): Promise<void>;
  acceptCall(): Promise<void>;
  rejectCall(reason: string): Promise<void>;
  switchCamera(): Promise<boolean>;
  toggleMicrophone(): Promise<boolean>;
  toggleCamera(): Promise<boolean>;
  toggleSpeakerphone(): Promise<boolean>;
  endCall(): Promise<void>;
  handleAppStateChange(state: string): Promise<void>;
  cleanupAllResources(): Promise<void>;
  getDiagnostics(): Promise<DiagnosticsSnapshot>;

  readonly onServerStateChanged: CodegenTypes.EventEmitter<ServerStateEvent>;
  readonly onPeerDiscovered: CodegenTypes.EventEmitter<DiscoveredPeerEvent>;
  readonly onPeerLost: CodegenTypes.EventEmitter<PeerLostEvent>;
  readonly onConnectionStateChanged: CodegenTypes.EventEmitter<ConnectionStateEvent>;
  readonly onCallStateChanged: CodegenTypes.EventEmitter<CallStateEvent>;
  readonly onIncomingCall: CodegenTypes.EventEmitter<IncomingCallEvent>;
  readonly onRemoteMediaStateChanged: CodegenTypes.EventEmitter<MediaStateEvent>;
  readonly onNetworkStatusChanged: CodegenTypes.EventEmitter<NetworkStatusEvent>;
  readonly onError: CodegenTypes.EventEmitter<PeerErrorEvent>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('LocalPeerCall');
