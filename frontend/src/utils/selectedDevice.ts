import { Device } from '../types';

export const deviceSelectionKey = (userId: string) => `pillbox:selected-device:${userId}`;
export function selectedPairedDevice(devices: Device[], userId?: string): Device | null {
  if (!userId) return null;
  const paired = devices.filter(device => device.user_id === userId);
  const selected = localStorage.getItem(deviceSelectionKey(userId));
  return paired.find(device => device.id === selected) ?? paired[0] ?? null;
}
export function notifyDevicesChanged() { window.dispatchEvent(new Event('pillbox:devices-changed')); }
