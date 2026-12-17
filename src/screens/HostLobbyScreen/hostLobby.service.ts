import { PeerCallBridge, type ServerInfo } from '../../native/PeerCallBridge';

export const hostLobbyService = {
  async getLocalIp(): Promise<string> {
    return PeerCallBridge.getLocalIpAddress();
  },

  async startServer(
    port: number,
    roomId: string,
    deviceName: string,
  ): Promise<ServerInfo> {
    return PeerCallBridge.startLocalServer(port, roomId, deviceName);
  },

  async stopServer(): Promise<void> {
    await PeerCallBridge.stopLocalServer();
  },
};
