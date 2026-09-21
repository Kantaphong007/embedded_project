import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, createHmac, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

export function setupAccess(apiKey: string) {
  // Must match setupIdentity() in wifi_web.cpp. Does not disclose the hardware API key.
  const hash = createHmac('sha256', apiKey).update('pillbox-setup-ap-v1').digest('hex');
  return { ssid: `PillBox_${hash.slice(0, 6).toUpperCase()}`, password: hash.slice(6, 22) };
}

const tokenHash = (value: string) => createHash('sha256').update(value).digest('hex');

@Injectable()
export class DeviceSetupService {
  constructor(private readonly prisma: PrismaService) {}

  private async lookupDevice(id: string) {
    const mac = /^(?:[a-f\d]{2}:){5}[a-f\d]{2}$/i.test(id) ? id.toUpperCase() : null;
    const device = mac
      ? await this.prisma.device.findFirst({ where: { mac_address: { equals: mac, mode: 'insensitive' } } })
      : await this.prisma.device.findUnique({ where: { id } });
    if (!device) throw new NotFoundException('ไม่พบกล่องยานี้ กรุณาตรวจสอบ QR บนกล่อง');
    return device;
  }

  private async availableDevice(id: string, userId: string) {
    const device = await this.lookupDevice(id);
    if (device.user_id && device.user_id !== userId) {
      throw new ForbiddenException('กล่องนี้จับคู่กับบัญชีอื่นอยู่ ให้เจ้าของเดิมยกเลิกการจับคู่ก่อน');
    }
    return device;
  }

  async info(id: string, userId: string) {
    const device = await this.availableDevice(id, userId);
    return {
      id: device.id, name: device.name, mac_address: device.mac_address,
      paired: device.user_id === userId, status: device.status,
      setup_ssid: setupAccess(device.api_key).ssid,
    };
  }

  async label(id: string, userId: string, role: string) {
    if (role !== 'ADMIN') throw new ForbiddenException('เฉพาะผู้ดูแลระบบสามารถพิมพ์ QR ได้');
    const device = await this.lookupDevice(id);
    return { id: device.id, name: device.name, mac_address: device.mac_address, setup_path: `/setup/${device.mac_address.toUpperCase()}`, ...setupAccess(device.api_key) };
  }

  async issue(id: string, userId: string) {
    const device = await this.availableDevice(id, userId);
    id = device.id;
    // 80 bits of entropy, short enough to paste/type into the offline portal.
    const token = randomBytes(10).toString('hex').toUpperCase();
    const expiresAt = new Date(Date.now() + 15 * 60_000);
    const session = await this.prisma.$transaction(async (tx) => {
      await tx.deviceSetupSession.deleteMany({
        where: { device_id: id, OR: [{ expires_at: { lt: new Date() } }, { user_id: userId, consumed_at: null }] },
      });
      return tx.deviceSetupSession.create({ data: { device_id: id, user_id: userId, token_hash: tokenHash(token), expires_at: expiresAt } });
    });
    return { token, session_id: session.id, expires_at: expiresAt.toISOString() };
  }

  async sessionStatus(id: string, userId: string, sessionId: string) {
    id = (await this.availableDevice(id, userId)).id;
    const session = await this.prisma.deviceSetupSession.findFirst({
      where: { id: sessionId, device_id: id, user_id: userId },
      include: { device: { select: { last_seen_at: true, user_id: true } } },
    });
    if (!session) throw new NotFoundException('ไม่พบรหัสตั้งค่านี้ กรุณาสร้างรหัสใหม่');
    // Firmware syncs only after it has persisted credentials and left setup mode.
    const completed = session.consumed_at && session.device.user_id === userId &&
      session.device.last_seen_at && session.device.last_seen_at >= session.consumed_at;
    return { completed: Boolean(completed), expires_at: session.expires_at.toISOString() };
  }

  async complete(deviceId: string, token: string) {
    const hash = tokenHash(token.replace(/[\s-]/g, '').toUpperCase());
    return this.prisma.$transaction(async (tx) => {
      const session = await tx.deviceSetupSession.findUnique({ where: { token_hash: hash } });
      if (!session || session.device_id !== deviceId || session.expires_at <= new Date()) {
        throw new ForbiddenException('รหัสตั้งค่าไม่ถูกต้องหรือหมดอายุ กรุณาสร้างรหัสใหม่บนเว็บไซต์');
      }
      // Lock the device row and atomically exclude a different owner.
      const claimed = await tx.device.updateMany({
        where: { id: deviceId, OR: [{ user_id: null }, { user_id: session.user_id }] },
        data: { user_id: session.user_id },
      });
      if (!claimed.count) throw new ConflictException('กล่องนี้จับคู่กับบัญชีอื่นแล้ว');
      const current = await tx.deviceSetupSession.findUnique({ where: { id: session.id } });
      if (!current || current.expires_at <= new Date()) throw new ForbiddenException('รหัสตั้งค่าถูกยกเลิกหรือหมดอายุแล้ว');
      if (current.consumed_at) {
        // Retries are allowed only while that pairing is still valid; unpair deletes sessions.
        return { ok: true, device_id: deviceId };
      }
      const consumed = await tx.deviceSetupSession.updateMany({
        where: { id: session.id, consumed_at: null, expires_at: { gt: new Date() } },
        data: { consumed_at: new Date() },
      });
      if (!consumed.count) throw new ConflictException('รหัสถูกใช้งานแล้ว กรุณาลองอีกครั้ง');
      for (let slot = 1; slot <= 3; slot++) {
        await tx.compartment.upsert({
          where: { device_id_slot_number: { device_id: deviceId, slot_number: slot } },
          update: {}, create: { device_id: deviceId, slot_number: slot },
        });
      }
      return { ok: true, device_id: deviceId };
    });
  }

  async unpair(id: string, userId: string, role = 'PATIENT') {
    return this.prisma.$transaction(async (tx) => {
      const released = await tx.device.updateMany({ where: { id, ...(role === 'ADMIN' ? {} : { user_id: userId }) }, data: { user_id: null } });
      if (!released.count) throw new NotFoundException('ไม่พบอุปกรณ์ที่จับคู่กับบัญชีนี้');
      await tx.deviceSetupSession.deleteMany({ where: { device_id: id } });
      await tx.compartment.updateMany({ where: { device_id: id }, data: { is_active: false, medication_id: null } });
      await tx.medication.updateMany({ where: { device_id: id }, data: { device_id: null } });
      await tx.deviceCommand.updateMany({
        where: { device_id: id, status: { in: ['PENDING', 'SENT'] } },
        data: { status: 'EXPIRED', result: 'ยกเลิกการจับคู่บัญชี', completed_at: new Date() },
      });
      return { ok: true };
    });
  }
}
