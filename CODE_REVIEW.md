# ผลสำรวจโค้ด Smart Pill Box

ตรวจโค้ดปัจจุบันใน workspace รวมการแก้ที่ยังไม่ commit: frontend, backend, Prisma schema/migration และสคริปต์ deploy โดยไม่ได้แก้พฤติกรรมระบบหรือ deploy ในรอบนี้ ไม่ได้อ่านไฟล์ credentials.local

ไม่พบ source firmware ESP32 ใน workspace นี้ จึงยืนยันได้ถึงข้อมูลและคำสั่งที่ backend ส่งออก ส่วนการหมุนมอเตอร์ การกันคำสั่งซ้ำบนเครื่อง และการทำงานตอนเน็ตขาดต้องตรวจ firmware เพิ่ม ไม่ได้ทดสอบกับฐานข้อมูล production หรือฮาร์ดแวร์จริง

P1 = ควรแก้ก่อนใช้งานจ่ายยาจริง; P2 = ทำให้ข้อมูลหรือหน้าจอผิด; ข้อพิจารณาด้านการออกแบบอยู่ท้ายรายงาน

## ปัญหาที่ควรแก้ก่อน

1. **[P1] กดจ่ายยาตอน Offline แล้วระบบบันทึกว่าจ่ายสำเร็จเอง**

   จุดอ้างอิง: `frontend/src/pages/Dashboard.tsx:67`

   เมื่อ device ไม่ ONLINE ฟังก์ชันสร้าง log DISPENSING รอ 2.5 วินาที แล้วเปลี่ยนเป็น DISPENSED โดยไม่รับผลจากเครื่อง และไม่มีขั้นตอนให้ผู้ใช้ยืนยันว่าได้จ่ายด้วยมือแล้ว ปุ่มที่ผู้ใช้กดยังใช้ชื่อ “จ่ายยา” เหมือนกรณีควบคุมฮาร์ดแวร์

   ยืนยันด้วยการ mount Dashboard และจำลอง device OFFLINE: ได้การเขียน DISPENSING → DISPENSED โดยไม่มีคำสั่งถึงเครื่อง แนวแก้คือแยก “สั่งเครื่องจ่ายยา” กับ “บันทึกการจ่ายด้วยมือ” และให้สถานะสำเร็จเกิดจากผลที่ยืนยันแล้ว

2. **[P1] กดสั่งจ่ายซ้ำได้ขณะคำสั่งเดิมยังรอ ESP32**

   จุดอ้างอิง: `frontend/src/pages/Dashboard.tsx:75`, `frontend/src/pages/Dashboard.tsx:98`, `backend/src/modules/device/device.service.ts:412`

   หลัง API รับคำสั่ง หน้าเว็บยกเลิก loading ทันที แต่ไม่มี log DISPENSING หรือ state ของคำสั่ง PENDING/SENT มาปิดปุ่ม ผู้ใช้จึงกดซ้ำได้ และ backend สร้าง DeviceCommand ใหม่ทุกครั้ง ไม่มี idempotency key หรือการตรวจคำสั่งที่ยังไม่เสร็จ การกันซ้ำด้วย event_id ป้องกันเฉพาะประวัติซ้ำ ไม่ได้รวมคำสั่งใหม่หลายรายการให้เหลือคำสั่งเดียว

   แนวแก้คือเก็บและติดตาม command_id บนหน้าเว็บ พร้อมป้องกันคำขอซ้ำฝั่ง backend ในธุรกรรมเดียวกัน ต้องกำหนดด้วยว่าการจ่ายซ้ำแบบตั้งใจทำอย่างไร

3. **[P1] คำสั่งค้างยังถูกส่งหลังปิดช่องหรือเปลี่ยนยาในช่องนั้น**

   จุดอ้างอิง: `backend/src/modules/device/device.service.ts:213`, `backend/src/modules/compartments/compartments.service.ts:50`

   queueCommand ตรวจสถานะช่องเฉพาะตอนสร้างคำสั่ง ส่วน claimCommands ไม่ตรวจซ้ำว่า is_active หรือ medication_id ยังตรงกับตอนสั่งหรือไม่ Payload คำสั่งมี slot/amount/schedule_id แต่ไม่มี medication_id ให้ตรวจความตรงกัน

   ยืนยันด้วย sync จำลอง: slot มี active=false และเปลี่ยนยาแล้ว แต่ response ยังมีคำสั่ง DISPENSE เก่า ต้องยกเลิก/ปฏิเสธคำสั่งที่เงื่อนไขเปลี่ยน และตรวจความถูกต้องอีกครั้งก่อนส่งจริง ผลที่มอเตอร์ทำยังขึ้นกับ firmware ซึ่งไม่มีให้ตรวจใน repo นี้

4. **[P1] เปิดแก้ข้อมูลยาแล้วเวลาและวันรับประทานเปลี่ยนเอง**

   จุดอ้างอิง: `frontend/src/components/MedicationForm.tsx:28`, `frontend/src/components/MedicationForm.tsx:68`, `frontend/src/components/MedicationForm.tsx:110`

   ฟอร์มเริ่มเป็น preset เสมอ หลังโหลด initialData แล้ว effect ของ preset อาจสร้างตารางทับรายการที่เพิ่งโหลด โดยยึด take_morning/take_noon/take_evening และตั้งวันเป็นทุกวัน ไม่ได้รักษาโหมด custom เดิม

   ยืนยันด้วยการ mount ฟอร์มที่มีเวลา custom 10:15 เฉพาะ MON พร้อม meal_timing=null และ flags เช้า/กลางวัน/เย็น: กดบันทึกโดยไม่แก้อะไรได้ 08:00, 12:00, 18:00 ทุกวัน แนวแก้คือรักษาโหมดและตารางเดิมตอน initialize และให้ effect สร้าง preset เฉพาะเมื่อผู้ใช้เลือกเปลี่ยนจริง

5. **[P1] แก้ชื่อยาก็ลบและสร้าง schedule ใหม่ทั้งหมด และไม่มี transaction**

   จุดอ้างอิง: `backend/src/modules/medications/medications.service.ts:70`, `backend/src/modules/device/device.service.ts:147`

   update ลบ schedules ก่อน แล้วจึง update ยาและสร้าง schedules ใหม่ ทำให้ ID เปลี่ยนแม้เวลาไม่เปลี่ยน ขณะที่ IntakeLog.schedule_id และ DeviceCommand.schedule_id ยังชี้ ID เดิม การ sync ที่ใช้ ID กันมื้อซ้ำจึงอาจมองมื้อที่จ่ายแล้วว่ายังไม่เสร็จ เพราะ fallback ตรวจเวลาใช้เฉพาะ log ที่ schedule_id เป็น null เท่านั้น หาก update ล้มเหลวหลัง deleteMany ตารางเดิมจะหาย

   ยืนยันกรณี update ล้มเหลวด้วย Prisma จำลอง: schedules ถูกลบไปแล้ว ต้อง update/upsert โดยรักษา ID มื้อเดิม และรวมการแก้ทั้งหมดไว้ใน transaction พร้อมกำหนดวิธีจัดการคำสั่งที่อ้างมื้อซึ่งถูกลบจริง

6. **[P1] วันหมดอายุถูกเก็บและแสดง แต่ไม่ถูกใช้ห้ามจ่ายยา**

   จุดอ้างอิง: `backend/src/modules/device/device.service.ts:126`, `backend/src/modules/device/device.service.ts:392`

   sync ใช้ c.is_active ตัดสินการเปิดช่องโดยไม่ตรวจ do_not_use_after และไม่ส่งวันหมดอายุไปใน slot payload; queueCommand ก็ไม่ตรวจวันหมดอายุ ยืนยันด้วย sync จำลองที่วันหมดอายุเป็นปี 2000: slot ยัง active=true และมี doses

   ควรกำหนดขอบเขตวันตามเขตเวลาของกล่อง แล้วตรวจทั้งตารางอัตโนมัติและคำสั่งจ่ายทันที พร้อมส่งข้อมูลที่ firmware ต้องใช้เมื่อออฟไลน์

7. **[P1] Event ของอุปกรณ์ไม่ตรวจความเป็นเจ้าของคำสั่ง/ยาให้ครบ**

   จุดอ้างอิง: `backend/src/modules/device/device.service.ts:285`, `backend/src/modules/device/device.service.ts:335`, `backend/src/modules/device/device.service.ts:382`

   DeviceAuthGuard ยืนยันเครื่องได้ แต่ closeCommand ค้นด้วย command_id อย่างเดียว ไม่มี device_id ส่วน resolveMedicationId ค้น medication_id/schedule_id ทั่วระบบโดยไม่ตรวจว่าอยู่ในเครื่องที่ยืนยันตัวตน ACK ยังปิดคำสั่งได้โดยไม่ตรวจว่าเป็นชนิดที่อนุญาตให้ ACK

   ยืนยันด้วย event ACK จาก device A: เงื่อนไข update คำสั่งไม่มี device_id จึงไม่ป้องกันการอ้าง ID ของเครื่องอื่น ต้องผูก command, schedule, medication และ slot กับอุปกรณ์ที่ยืนยันตัวตน รวมถึงตรวจชนิดคำสั่ง

## ข้อมูลและหน้าจอที่ไม่สอดคล้องกัน

8. **[P2] รูปยาและคำแนะนำที่พิมพ์เองไม่ถูกบันทึกจริง**

   จุดอ้างอิง: `frontend/src/components/MedicationForm.tsx:185`, `frontend/src/components/MedicationForm.tsx:260`, `backend/src/modules/medications/dto/create-medication.dto.ts:17`, `backend/src/main.ts:20`, `backend/prisma/schema.prisma:63`

   Frontend ส่ง image_url/instructions แต่ DTO และ schema ไม่มี fields เหล่านี้ ValidationPipe เปิด whitelist และตัด fields ที่ไม่รู้จักทิ้งเงียบ ๆ Boolean ของคำแนะนำสำเร็จรูปยังถูกบันทึกได้ แต่ข้อความ “อื่นๆ” และรูปไม่ถูกเก็บ ยืนยันผ่าน ValidationPipe จริงแล้ว ควรออกแบบที่เก็บรูปและคำแนะนำให้ครบทั้ง API/database และทดสอบบันทึกแล้วอ่านกลับ

9. **[P2] หน้าแผนรายวันกับ ESP32 จับคู่ประวัติคนละกติกา**

   จุดอ้างอิง: `backend/src/modules/schedules/schedules.service.ts:218`, `backend/src/modules/device/device.service.ts:147`

   getDailyPlan ไม่ให้ความสำคัญกับ schedule_id แต่จับ log ที่เวลาใกล้ที่สุดภายใน ±120 นาที ส่วน sync ใช้ schedule_id ก่อน แต่กรณีไม่มี ID ใช้ log เดียวทำให้หลายมื้อเป็น done ได้ ไม่มี usedLogIds แบบหน้าแผน

   ยืนยันสองกรณี: log ที่ระบุ s2 ถูกแผนรายวันจับให้ s1; และ log เดียวที่ไม่มี schedule_id ทำให้ทั้งมื้อ 08:00/09:00 เป็น done ใน sync ควรมีตัวจับคู่ร่วมกัน ใช้ ID ก่อน และจับคู่หนึ่ง log กับหนึ่งมื้อเฉพาะเมื่อจำเป็น

10. **[P2] Dashboard ถือว่าจ่ายครบทั้งวันเมื่อยาชนิดนั้นจ่ายเพียงหนึ่งมื้อ**

    จุดอ้างอิง: `frontend/src/pages/Dashboard.tsx:240`

    isDone ตรวจเพียง medication_id และวันที่ ไม่ตรวจ schedule_id ดังนั้นยาเช้า/กลางวัน/เย็นจะขึ้น “จ่ายยาแล้ววันนี้” และแทนที่ปุ่มจ่ายหลังมี log สำเร็จครั้งแรก อีกทั้งตารางประจำวันแสดงทุก schedule โดยไม่กรอง days_of_week ควรแสดงสถานะและการกระทำต่อมื้อของวันที่เลือก

11. **[P2] ยกเลิกตัวเลือกก่อนอาหาร/หลังอาหารแล้วค่าเดิมยังอยู่**

    จุดอ้างอิง: `frontend/src/components/MedicationForm.tsx:503`, `backend/src/modules/medications/medications.service.ts:92`

    การกดยกเลิกตั้ง meal_timing=undefined ซึ่งหายจาก JSON; Prisma update จึงไม่แก้ค่าที่บันทึกไว้ ยืนยัน payload จากฟอร์มจริงแล้ว ควรใช้ null เป็นคำสั่งล้างค่า และแยกความหมายจากการไม่ส่ง field

12. **[P2] ช่องเวลาในฟอร์มยาอนุญาตค่าว่าง แต่ backend ตีความเป็นเที่ยงคืน**

    จุดอ้างอิง: `frontend/src/components/MedicationForm.tsx:649`, `backend/src/modules/medications/dto/create-medication.dto.ts:4`, `backend/src/modules/device/device.service.ts:46`

    input เวลาไม่มี required และ ScheduleItemDto ตรวจแค่ IsString ต่างจาก CreateScheduleDto ที่ตรวจ HH:mm และรหัสวัน ยืนยันว่าเวลา '' และวัน INVALID ผ่าน ValidationPipe ของ medication ได้; toMinutes('') คืน 0 ควรใช้ validation เดียวกันทุกช่องทาง

13. **[P2] กติกาจำนวนเม็ดยังต่างกันระหว่างรายการยาและคำสั่งจ่าย**

    จุดอ้างอิง: `backend/src/modules/medications/dto/create-medication.dto.ts:25`, `backend/src/modules/device/dto/dispense-command.dto.ts:21`

    รายการยาเพิ่งแก้ให้เป็น integer ตั้งแต่ 1 แต่ไม่มีเพดาน; คำสั่งจ่ายยังรับ number ทศนิยมและจำกัดสูงสุด 9 ยืนยันว่าเพิ่มยา 10 เม็ดผ่าน แต่ Dashboard ส่ง amount=10 ไปสั่งเครื่องแล้วถูกปฏิเสธ ส่วน API สั่งจ่ายรับ 1.5 ได้ นอกจากนี้ queueCommand ใช้จำนวนจากยาถ้าไม่ได้ส่ง amount โดยไม่มีการตรวจเพดานซ้ำ ควรกำหนดขอบเขตตามความสามารถของเครื่องแล้วใช้ร่วมกันทุกทาง

14. **[P2] ปฏิทินแสดง “ทานช้า” และ “จ่ายไม่สำเร็จ” เป็น “ข้าม”**

    จุดอ้างอิง: `frontend/src/pages/CalendarView.tsx:79`, `frontend/src/pages/CalendarView.tsx:237`, `frontend/src/pages/CalendarView.tsx:289`

    สี/ข้อความส่วนใหญ่แยกแค่ DISPENSED กับสถานะอื่น ทั้งที่ backend ส่ง TAKEN_LATE, SKIPPED, FAILED ได้ สถิติก็นับเพียง DISPENSED/MISSED ทำให้ทานช้าไม่ถูกนับเป็นจ่ายแล้ว ควรใช้ status mapping เดียวกับแผนรายวันและนิยามตัวเลขให้ตรงกัน

15. **[P2] สถานะอุปกรณ์และผลจ่ายยาไม่ได้อัปเดตสอดคล้องกันทุกหน้า**

    จุดอ้างอิง: `frontend/src/components/Navbar.tsx:27`, `frontend/src/pages/Dashboard.tsx:63`, `frontend/src/pages/Devices.tsx:33`, `frontend/src/pages/Devices.tsx:74`

    Sidebar ที่แก้แล้ว polling ทุก 15 วินาที แต่ Dashboard/Devices โหลดครั้งแรกหรือเมื่อผู้ใช้กดรีเฟรชเท่านั้น Devices ยังมีจุดสีเขียวกระพริบตายตัว แม้ status=OFFLINE หลังเครื่องรายงานผลจ่าย Dashboard ก็ไม่ได้ติดตามต่ออัตโนมัติ จึงเห็นสถานะเก่าจนรีเฟรช ควรแชร์แหล่งข้อมูลอุปกรณ์และมีการติดตามผลคำสั่ง

16. **[P2] เปิดดูแผนย้อนหลัง แต่ใช้ตารางและสถานะช่องในปัจจุบัน**

    จุดอ้างอิง: `backend/src/modules/schedules/schedules.service.ts:184`, `backend/src/modules/schedules/schedules.service.ts:234`

    getDailyPlan(date) โหลด schedules ปัจจุบัน และถ้าไม่มี log จะใช้ compartment.is_active ปัจจุบันด้วย การเพิ่ม/แก้เวลา/ปิดช่องวันนี้จึงเปลี่ยนภาพของวันเก่าได้ รวมถึงสร้างรายการขาดยาในวันที่ยังไม่เคยมีตารางนั้น ต้องกำหนด effective dates หรือเก็บประวัติการเปลี่ยนตารางเพื่อให้รายงานย้อนหลังเชื่อถือได้

17. **[P2] ผูกยาเข้าช่องแล้ว Medication.device_id ไม่เปลี่ยนตาม**

    จุดอ้างอิง: `backend/src/modules/compartments/compartments.service.ts:50`, `backend/src/modules/schedules/schedules.service.ts:81`

    การจัดช่องแก้เฉพาะ Compartment.medication_id แต่ตัวกรองตารางตาม device_id ใช้ Medication.device_id จึงอาจไม่พบยาที่อยู่ในกล่องจริง หรือยังชี้เครื่องเดิม ควรมีแหล่งความจริงเดียว เช่นกรองผ่าน compartment.device_id หรือปรับความสัมพันธ์พร้อมกันใน transaction

18. **[P2] สวิตช์เปิด/ปิดช่องยาค้างค่าจาก local state แม้ข้อมูลจริงเปลี่ยน**

    จุดอ้างอิง: `frontend/src/components/CompartmentBox.tsx:26`, `frontend/src/components/CompartmentBox.tsx:61`

    overrideActive ตั้งเมื่อกดสวิตช์และมีลำดับเหนือ props เสมอ แต่ไม่เคยล้างเมื่อ request เสร็จหรือข้อมูลใหม่มา การรีเฟรชหลังแก้จากอีกหน้า/อีกเครื่องจึงยังแสดงค่าที่กดไว้ครั้งก่อน และไม่ได้กัน request สวิตช์ซ้อนกัน ควรใช้ override เฉพาะช่วง pending แล้วกลับไปยึดค่าที่ server ยืนยัน

19. **[P2] Token หมดอายุแล้วหน้าเว็บยังทำเหมือนล็อกอินอยู่**

    จุดอ้างอิง: `frontend/src/components/ProtectedRoute.tsx:8`, `frontend/src/context/AuthContext.tsx:23`, `frontend/src/api/client.ts:37`

    ProtectedRoute ตรวจเพียงว่ามี token หรือ user ใน localStorage โดยไม่ตรวจ session และไม่มี response interceptor จัดการ 401 หลายหน้าจับ error โดยแค่ log หรือไม่มี catch ทำให้แสดงข้อมูลว่าง/เก่าแทนการพากลับล็อกอิน ควรตรวจ /auth/me เมื่อเริ่ม session และเคลียร์ session เมื่อได้รับ 401 โดยไม่อ้างว่าปัญหานี้ข้ามการตรวจ JWT ฝั่ง backend ได้

20. **[P2] กดแก้ไขจากหน้ารายละเอียดยาเปิดฟอร์มสองที่ และรายละเอียดค้างค่าเก่า**

    จุดอ้างอิง: `frontend/src/components/MedicationDetailModal.tsx:50`, `frontend/src/components/MedicationDetailModal.tsx:326`, `frontend/src/pages/Medications.tsx:303`

    ปุ่มแก้ไขเรียก onEdit จาก parent พร้อมกับ setIsEditing(true) ทำให้หน้าจัดการยาซึ่งส่ง onEdit เปิด modal เพิ่ม/แก้ไขอีกอัน ขณะที่ modal รายละเอียดยังคงเปิดและเข้าโหมดแก้ไขด้วย ส่วนการแก้ภายใน modal จะ refresh รายการ แต่ viewingMed ยังเป็น object เดิม จึงกลับไปเห็นรายละเอียดเก่าได้ ควรเลือกเส้นทางแก้ไขเพียงเส้นทางเดียว และอัปเดต medication ที่กำลังเปิดจากผลบันทึก

## ข้อพิจารณาที่ต้องตกลงความหมายก่อนแก้

- ระบบตั้งใจใช้ข้อมูลร่วมกันทุกบัญชีตาม `DEPLOYMENT.md` และปิดสมัครบน production แล้ว จึงไม่ถือว่าการไม่มี user filter เป็นข้อผิดพลาดสำหรับเจ้าของคนเดียว แต่ user_id/role ที่มีอยู่ยังไม่ทำให้แยกผู้ป่วยหรือจำกัดสิทธิ์ได้ หากขยายเป็นหลายบัญชีต้องทำ authorization ให้ครบก่อน
- ลบยาแล้วประวัติถูกลบตามด้วย onDelete: Cascade (`backend/prisma/schema.prisma:118`) และหน้าต่างยืนยันแจ้งผลนี้แล้ว นี่เป็นพฤติกรรมที่ออกแบบไว้ แต่ถ้าต้องเก็บประวัติย้อนหลังควรใช้ archive/soft delete แทน
- take_as_needed หรือ “กินเฉพาะเวลาที่มีอาการ” ยังเป็นคำแนะนำเท่านั้น ไม่ได้เปลี่ยนการสร้างตารางหรือ payload ของเครื่อง ต้องกำหนดว่าต้องหยุดจ่ายอัตโนมัติหรือเป็นเพียงข้อความบนฉลาก
- timezone_offset ของอุปกรณ์มีผลกับ local_epoch แต่การเลือกวัน/ช่วงวันของ sync ใช้ timezone ของ process (`device.service.ts:107`) การ deploy ปัจจุบันตั้ง Asia/Bangkok จึงตรงกับเครื่องไทย; ถ้ารองรับกล่องต่างเขตเวลาต้องแก้การคำนวณวันตามเครื่อง
- ชื่อยาที่ระบุ “ภาษาอังกฤษเท่านั้น” เป็นข้อความแนะนำตามงานก่อนหน้า ยังไม่มี validation ภาษา ถ้าต้องการบังคับจริงควรกำหนดชุดอักขระที่รับได้ทั้ง UI/API
- Development เปิด mock fallback เมื่อ API ผิดพลาดทุกชนิด รวมถึงรหัสผ่านผิดหรือ validation ไม่ผ่าน (`frontend/src/api/client.ts:326`) ทำให้ทดสอบแล้วดูเหมือนบันทึกสำเร็จ ทั้งที่ข้อมูลจริงไม่เปลี่ยน ควรเปิด demo mode อย่างชัดเจน แยกจากโหมดทดสอบ API จริง
- `drink_plenty_water` เริ่ม true แต่ instructions เริ่มว่างในฟอร์มเพิ่มยา ทำให้ UI ไม่ติ๊ก “ดื่มน้ำตามมาก ๆ” แต่ส่ง flag=true เมื่อบันทึกโดยไม่แตะคำแนะนำ ควรใช้แหล่ง state เดียว

## หลักฐานการตรวจ

- รันทดสอบจำลองด้วย ValidationPipe/บริการ backend จริงและ Prisma stub: fields รูป/คำแนะนำถูกตัด, เวลาและวันผิดรูปแบบผ่าน, กติกาจำนวนไม่ตรงกัน, schedule หายเมื่อ update ล้มเหลว, ยาหมดอายุยัง active, log เดียวทำให้หลายมื้อ done, คำสั่งค้างยังส่งหลังปิดช่อง, ACK ไม่กรองเครื่องเจ้าของ, daily plan จับ log ผิดมื้อ
- Mount React components ใน jsdom: ยืนยัน custom schedule ถูกทับ, การล้าง meal_timing ไม่อยู่ใน JSON, และ offline dispense บันทึกสำเร็จเอง
- ชุดทดสอบเดิม medication-dose/medication-expiry ผ่าน 6 tests; budget-watch ผ่าน 8 tests; bash syntax และ git diff --check ผ่าน
- ชุดทดสอบข้างต้นเป็นการจำลองในเครื่อง ไม่มีการเขียนข้อมูล production หรือส่งคำสั่งไปฮาร์ดแวร์ ไม่ได้ตรวจช่องโหว่ dependencies กับฐานข้อมูลภายนอก

ลำดับเสนอ: แก้การจ่ายยา/คำสั่งค้างและการแก้ตารางเวลา (1–7) ก่อน จากนั้นแก้ข้อมูลที่หายและการจับคู่ประวัติ (8–14) แล้วรวมสถานะหน้าจอและการจัดการ session (15–20)
