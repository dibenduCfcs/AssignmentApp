import { MAX_PORT, MIN_PORT } from './constants';

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export function isValidIpv4(ip: string): boolean {
  return IPV4_REGEX.test(ip.trim());
}

export function parseValidPort(portText: string): number | null {
  const parsed = Number.parseInt(portText.trim(), 10);
  if (Number.isNaN(parsed) || parsed < MIN_PORT || parsed > MAX_PORT) {
    return null;
  }
  return parsed;
}
