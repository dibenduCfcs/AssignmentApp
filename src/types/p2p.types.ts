export type ScreenRoute =
  | 'ModeSelection'
  | 'HostLobby'
  | 'ClientDiscovery'
  | 'IncomingCall'
  | 'VideoCall';

export type AppMode = 'idle' | 'host' | 'client';

export type ConnectionStatus =
  | 'idle'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export type CallStatus =
  | 'idle'
  | 'calling'
  | 'incoming'
  | 'connecting'
  | 'active'
  | 'reconnecting'
  | 'rejected'
  | 'ended';

export type ServerStatus = 'idle' | 'running' | 'stopped' | 'error';

export interface DiscoveredPeer {
  serviceName: string;
  deviceName: string;
  ip: string;
  port: number;
  roomId: string;
}

export interface IncomingCallInfo {
  callerName: string;
  callerIp: string;
  roomId: string;
}

export interface MediaControlState {
  isMuted: boolean;
  isCameraEnabled: boolean;
  isFrontCamera: boolean;
  isSpeakerOn: boolean;
}

export interface RemoteMediaState {
  isMuted: boolean;
  isCameraEnabled: boolean;
}

export interface PermissionSnapshot {
  cameraGranted: boolean;
  microphoneGranted: boolean;
  allGranted: boolean;
  blockedPermanently: boolean;
}

export interface NetworkSnapshot {
  isConnected: boolean;
  localIp: string;
  reason: string;
}

export interface PeerErrorInfo {
  code: string;
  message: string;
  recoverable: boolean;
}
