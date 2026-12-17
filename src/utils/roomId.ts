const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomId(): string {
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    const index = Math.floor(Math.random() * ROOM_CHARS.length);
    suffix += ROOM_CHARS[index];
  }
  return `P2P-${suffix}`;
}

export function isValidRoomId(roomId: string): boolean {
  const trimmed = roomId.trim();
  return trimmed.length >= 4 && trimmed.length <= 24;
}
