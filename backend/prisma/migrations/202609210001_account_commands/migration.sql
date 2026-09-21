ALTER TABLE "DeviceCommand" ADD COLUMN "user_id" TEXT;
UPDATE "DeviceCommand" AS c SET "user_id" = d."user_id" FROM "Device" AS d WHERE c."device_id" = d."id";
UPDATE "Medication" AS m SET "user_id" = d."user_id" FROM "Device" AS d WHERE m."device_id" = d."id" AND m."user_id" IS NULL AND d."user_id" IS NOT NULL;
