import { PeerCallBridge } from '../../native/PeerCallBridge';

export const incomingCallService = {
  async acceptIncomingCall(): Promise<void> {
    await PeerCallBridge.acceptCall();
  },

  async rejectIncomingCall(reason = 'Call declined by host'): Promise<void> {
    await PeerCallBridge.rejectCall(reason);
  },
};
