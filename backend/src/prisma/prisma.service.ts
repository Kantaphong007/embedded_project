import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { affectsDevices, changeBus } from '../modules/device/change-bus';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super();
    // เคาะกระดิ่งจากจุดเดียว: การแก้ยา ตารางเวลา ช่องยา คำสั่ง หรือประวัติการกินยาจากหน้าไหนก็ตาม
    // จะปลุกกล่องที่เปิด /api/device/wait รออยู่ ไม่ต้องไล่ใส่ในทุก service แล้วเสี่ยงลืมบางจุด
    //
    // เคาะหลัง query สำเร็จเท่านั้น query ที่ล้มเหลวไม่ได้เปลี่ยนอะไร
    this.$use(async (params, next) => {
      const result = await next(params);
      if (affectsDevices(params)) changeBus.notify();
      return result;
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
