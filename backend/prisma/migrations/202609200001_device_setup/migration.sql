CREATE TABLE "DeviceSetupSession" (
    "id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeviceSetupSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DeviceSetupSession_token_hash_key" ON "DeviceSetupSession"("token_hash");
CREATE INDEX "DeviceSetupSession_device_id_expires_at_idx" ON "DeviceSetupSession"("device_id", "expires_at");
ALTER TABLE "DeviceSetupSession" ADD CONSTRAINT "DeviceSetupSession_device_id_fkey"
    FOREIGN KEY ("device_id") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeviceSetupSession" ADD CONSTRAINT "DeviceSetupSession_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
