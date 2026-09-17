/**
 * ค่าตั้งต้นจาก environment พร้อมการตรวจความปลอดภัยตอนขึ้น production
 *
 * รวมไว้ที่เดียวเพื่อไม่ให้ค่า default สำหรับ dev หลุดไปใช้บนเครื่องจริง
 */

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/** ค่า default ที่ใช้ได้เฉพาะตอน dev เท่านั้น */
const DEV_JWT_SECRET = 'smart_pill_dispenser_jwt_secret_key_2026';

function readJwtSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (secret && secret.length >= 32) return secret;

  if (IS_PRODUCTION) {
    // ถ้าปล่อยให้ใช้ค่า default บน production ใครก็ปลอม token เข้าระบบได้
    throw new Error(
      'ต้องตั้ง JWT_SECRET ความยาวอย่างน้อย 32 ตัวอักษรก่อนรันบน production ' +
        '(สร้างด้วย: openssl rand -base64 48)',
    );
  }

  if (secret) {
    console.warn('⚠️  JWT_SECRET สั้นกว่า 32 ตัวอักษร ใช้ได้เฉพาะตอน dev');
    return secret;
  }

  console.warn('⚠️  ไม่ได้ตั้ง JWT_SECRET กำลังใช้ค่า default สำหรับ dev เท่านั้น');
  return DEV_JWT_SECRET;
}

export const JWT_SECRET = readJwtSecret();

export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

/**
 * โดเมนของหน้าเว็บที่อนุญาตให้เรียก API ผ่านเบราว์เซอร์ (คั่นด้วย comma)
 *
 * ESP32 ไม่ใช่เบราว์เซอร์จึงไม่ถูก CORS บังคับ การปิด origin ที่นี่ไม่กระทบอุปกรณ์
 * ถ้าเสิร์ฟหน้าเว็บกับ API ที่โดเมนเดียวกัน (ผ่าน Caddy) ก็ไม่ต้องตั้งค่านี้เลย
 */
export function readCorsOrigins(): string[] | boolean {
  const raw = process.env.CORS_ORIGIN?.trim();

  if (!raw) {
    // dev: เปิดกว้างเพื่อให้ Vite ที่ port 5173 เรียกได้
    // production: ปิดไว้ เพราะ deploy แบบโดเมนเดียวกันไม่ต้องใช้ CORS
    return IS_PRODUCTION ? false : true;
  }

  if (raw === '*') {
    if (IS_PRODUCTION) {
      console.warn('⚠️  CORS_ORIGIN=* บน production เปิดให้ทุกเว็บเรียก API ได้');
    }
    return true;
  }

  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export const PORT = parseInt(process.env.PORT || '3000', 10);
