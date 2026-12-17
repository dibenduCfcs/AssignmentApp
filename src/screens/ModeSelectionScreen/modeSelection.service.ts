import { PeerCallBridge } from '../../native/PeerCallBridge';

export const modeSelectionService = {
  async fetchEnvironmentInfo(): Promise<{ localIp: string; deviceName: string }> {
    const [localIp, deviceName] = await Promise.all([
      PeerCallBridge.getLocalIpAddress(),
      PeerCallBridge.getDeviceName(),
    ]);
    return { localIp, deviceName };
  },

  async resetNativeState(): Promise<void> {
    await PeerCallBridge.cleanupAllResources();
  },
};
