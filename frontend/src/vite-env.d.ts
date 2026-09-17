/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * ที่อยู่ของ backend เช่น http://192.168.1.100:3000
   * ปล่อยว่างไว้เมื่อ deploy แบบโดเมนเดียวกัน (เรียก /api ตรงๆ)
   */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
