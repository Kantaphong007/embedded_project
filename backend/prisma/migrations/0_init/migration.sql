-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'PATIENT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Device" (
    "id" TEXT NOT NULL,
    "mac_address" TEXT NOT NULL,
    "api_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OFFLINE',
    "user_id" TEXT,
    "last_seen_at" TIMESTAMP(3),
    "firmware_version" TEXT,
    "ip_address" TEXT,
    "rssi" INTEGER,
    "timezone_offset" INTEGER NOT NULL DEFAULT 420,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Compartment" (
    "id" TEXT NOT NULL,
    "slot_number" INTEGER NOT NULL,
    "device_id" TEXT NOT NULL,
    "medication_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Compartment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Medication" (
    "id" TEXT NOT NULL,
    "rfid_code" TEXT,
    "device_id" TEXT,
    "user_id" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "amount_per_dose" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "meal_timing" TEXT,
    "take_morning" BOOLEAN NOT NULL DEFAULT false,
    "take_noon" BOOLEAN NOT NULL DEFAULT false,
    "take_evening" BOOLEAN NOT NULL DEFAULT false,
    "take_bedtime" BOOLEAN NOT NULL DEFAULT false,
    "take_immediately_after" BOOLEAN NOT NULL DEFAULT false,
    "before_meal_30_60_min" BOOLEAN NOT NULL DEFAULT false,
    "take_until_finished" BOOLEAN NOT NULL DEFAULT false,
    "drink_plenty_water" BOOLEAN NOT NULL DEFAULT false,
    "causes_drowsiness" BOOLEAN NOT NULL DEFAULT false,
    "avoid_milk_antacids" BOOLEAN NOT NULL DEFAULT false,
    "take_as_needed" BOOLEAN NOT NULL DEFAULT false,
    "do_not_use_after" TIMESTAMP(3),
    "source" TEXT NOT NULL DEFAULT 'WEB',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Medication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Schedule" (
    "id" TEXT NOT NULL,
    "medication_id" TEXT NOT NULL,
    "label" TEXT,
    "scheduled_time" TEXT NOT NULL,
    "days_of_week" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntakeLog" (
    "id" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "medication_id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "schedule_id" TEXT,
    "slot_number" INTEGER,
    "amount" DOUBLE PRECISION,
    "source" TEXT NOT NULL DEFAULT 'DEVICE',
    "note" TEXT,
    "event_id" TEXT,
    "command_id" TEXT,

    CONSTRAINT "IntakeLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeviceCommand" (
    "id" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'DISPENSE',
    "slot_number" INTEGER,
    "medication_id" TEXT,
    "schedule_id" TEXT,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "result" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "delivered_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "DeviceCommand_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Device_mac_address_key" ON "Device"("mac_address");

-- CreateIndex
CREATE UNIQUE INDEX "Device_api_key_key" ON "Device"("api_key");

-- CreateIndex
CREATE UNIQUE INDEX "Compartment_medication_id_key" ON "Compartment"("medication_id");

-- CreateIndex
CREATE UNIQUE INDEX "Compartment_device_id_slot_number_key" ON "Compartment"("device_id", "slot_number");

-- CreateIndex
CREATE UNIQUE INDEX "Medication_rfid_code_key" ON "Medication"("rfid_code");

-- CreateIndex
CREATE UNIQUE INDEX "IntakeLog_event_id_key" ON "IntakeLog"("event_id");

-- CreateIndex
CREATE INDEX "IntakeLog_device_id_timestamp_idx" ON "IntakeLog"("device_id", "timestamp");

-- CreateIndex
CREATE INDEX "IntakeLog_medication_id_timestamp_idx" ON "IntakeLog"("medication_id", "timestamp");

-- CreateIndex
CREATE INDEX "IntakeLog_schedule_id_idx" ON "IntakeLog"("schedule_id");

-- CreateIndex
CREATE INDEX "DeviceCommand_device_id_status_idx" ON "DeviceCommand"("device_id", "status");

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Compartment" ADD CONSTRAINT "Compartment_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Compartment" ADD CONSTRAINT "Compartment_medication_id_fkey" FOREIGN KEY ("medication_id") REFERENCES "Medication"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Medication" ADD CONSTRAINT "Medication_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "Device"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Medication" ADD CONSTRAINT "Medication_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_medication_id_fkey" FOREIGN KEY ("medication_id") REFERENCES "Medication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntakeLog" ADD CONSTRAINT "IntakeLog_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntakeLog" ADD CONSTRAINT "IntakeLog_medication_id_fkey" FOREIGN KEY ("medication_id") REFERENCES "Medication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceCommand" ADD CONSTRAINT "DeviceCommand_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

