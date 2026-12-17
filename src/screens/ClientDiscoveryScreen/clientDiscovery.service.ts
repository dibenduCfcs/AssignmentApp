import { PeerCallBridge } from '../../native/PeerCallBridge';

export const clientDiscoveryService = {
  async startDiscovery(): Promise<void> {
    await PeerCallBridge.startDiscovery();
  },

  async stopDiscovery(): Promise<void> {
    await PeerCallBridge.stopDiscovery();
  },

  async connectToHost(
    ip: string,
    port: number,
    roomId: string,
    deviceName: string,
  ): Promise<void> {
    await PeerCallBridge.connectToHost(ip, port, roomId, deviceName);
  },

  async disconnect(): Promise<void> {
    await PeerCallBridge.disconnectFromHost();
  },

  async reconnect(): Promise<void> {
    await PeerCallBridge.reconnectToHost();
  },

  async initiateVideoCall(): Promise<void> {
    await PeerCallBridge.startVideoCall();
  },
};
