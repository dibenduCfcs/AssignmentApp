import {
  PeerCallBridge,
  type DiagnosticsSnapshot,
} from '../../native/PeerCallBridge';

export const videoCallService = {
  async toggleMicrophone(): Promise<boolean> {
    return PeerCallBridge.toggleMicrophone();
  },

  async toggleCamera(): Promise<boolean> {
    return PeerCallBridge.toggleCamera();
  },

  async switchCamera(): Promise<boolean> {
    return PeerCallBridge.switchCamera();
  },

  async toggleSpeakerphone(): Promise<boolean> {
    return PeerCallBridge.toggleSpeakerphone();
  },

  async endCall(): Promise<void> {
    await PeerCallBridge.endCall();
  },

  async fetchDiagnostics(): Promise<DiagnosticsSnapshot> {
    return PeerCallBridge.getDiagnostics();
  },
};
