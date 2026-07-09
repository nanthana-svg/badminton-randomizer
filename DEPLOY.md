# Deploy ฟรี (Render + Supabase)

ใช้ได้โดยไม่ต้องเปิดคอมตลอด แต่ต้องมีอินเทอร์เน็ตตอนเล่น

## ภาพรวม

- **Render (ฟรี)** = รันเว็บให้เปิดตลอด (ถ้าไม่มีคนใช้ 15 นาที จะหลับ — เปิดครั้งแรกอาจช้า ~30 วิ)
- **Supabase (ฟรี)** = เก็บสถิติและสถานะเกมถาวร (Render ฟรีเก็บไฟล์ไม่ได้)

---

## ขั้นตอนที่ 1: สร้าง Supabase

1. ไปที่ [supabase.com](https://supabase.com) สมัครฟรี
2. สร้าง Project ใหม่
3. ไปที่ **SQL Editor** แล้วรันไฟล์ `supabase-setup.sql`
4. ไปที่ **Project Settings → API** แล้วคัดลอก:
   - `Project URL` → ใช้เป็น `SUPABASE_URL`
   - `service_role` key → ใช้เป็น `SUPABASE_SERVICE_ROLE_KEY`  
     (ห้ามเอา key นี้ไปใส่ในเว็บฝั่งลูกค้า)

---

## ขั้นตอนที่ 2: อัปโหลดโค้ดขึ้น GitHub

1. สร้าง repo ใหม่บน GitHub
2. push โปรเจกต์นี้ขึ้น GitHub

```bash
git add .
git commit -m "Prepare free cloud deploy"
git remote add origin https://github.com/<username>/badmintun.git
git push -u origin main
```

---

## ขั้นตอนที่ 3: Deploy บน Render

1. ไปที่ [render.com](https://render.com) สมัครฟรี
2. กด **New → Blueprint** หรือ **New Web Service**
3. เชื่อม GitHub repo นี้
4. ตั้งค่า:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** Free
5. เพิ่ม Environment Variables:
   - `SUPABASE_URL` = URL จาก Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` = service_role key จาก Supabase
6. กด Deploy

เมื่อเสร็จจะได้ URL เช่น `https://badmintun.onrender.com`

---

## วิธีใช้งาน

- แชร์ URL จาก Render ให้ทุกคนในกลุ่ม
- เปิดจาก iPhone Safari ได้เลย
- สถิติ sync กันทุกเครื่อง
- ปิดแท็บแล้วเปิดใหม่ ข้อมูลยังอยู่

---

## หมายเหตุแพลนฟรี

| เรื่อง | รายละเอียด |
|--------|------------|
| เว็บหลับ | ไม่มีคนใช้ 15 นาที Render จะหลับ — ครั้งแรกหลังหลับอาจโหลดช้า |
| ข้อมูล | เก็บใน Supabase ไม่หายเมื่อ Render restart |
| คอมบ้าน | ไม่ต้องเปิด `npm start` อีกแล้ว |
| Wi-Fi เดียวกัน | ไม่จำเป็นแล้ว ใช้ 4G/5G ได้ |

---

## รันบนเครื่องตัวเอง (ทดสอบ)

คัดลอก `.env.example` เป็น `.env` แล้วใส่ค่า Supabase หรือเว้นว่างเพื่อใช้ไฟล์ `data/` แทน

```bash
npm start
```
