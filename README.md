# Maktab LMS — xususiy maktab uchun o'quv va boshqaruv tizimi

Bitta ilovada: **onlayn darslar (LMS)** va **maktab boshqaruvi (ERP)**. Telefonda ham, kompyuterda ham ishlaydi. Direktor hammasini bitta ekranda ko'radi.

[![Vercel'ga joylash](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhojimurodbektemirov-ui%2Fmaktab-lms&project-name=maktab-lms&repository-name=maktab-lms-online&stores=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22neon%22%2C%22integrationSlug%22%3A%22neon%22%7D%5D)

![Direktor paneli](docs/screenshots/direktor-panel.png)

## Qaysi muammolarni hal qiladi

"400 o'quvchi, 30 ta Telegram guruh va bitta Excel" holatidagi maktab uchun beshta asosiy jarayon:

| Muammo | Tizimdagi yechim |
|---|---|
| **To'lov** | Click, Payme va naqd to'lovlar o'quvchi balansiga avtomatik yoziladi. Oylik kontrakt har oy 1-sanada hisoblanadi (chegirma hisobga olinadi). Qarz bo'lsa ota-onaga Telegram va ilova orqali eslatma boradi. |
| **Davomat** | O'qituvchi yo'qlamani telefonda 4 holat bilan belgilaydi (keldi, kechikdi, sababli, kelmadi). Kelmagan yoki kechikkan o'quvchining ota-onasi **darhol** xabar oladi. |
| **Ota-onalar** | Ota-onaning shaxsiy sahifasida: bugungi davomat, baholar, fanlar bo'yicha o'zlashtirish, uy vazifalari holati, bugungi darslar, balans va "Click/Payme orqali to'lash" tugmalari. |
| **Dars jadvali** | O'qituvchi kelmasa, tizim shu soatda **bo'sh** va **shu fanni o'tadigan** o'qituvchilarni yuklamasi bo'yicha saralab taklif qiladi. Bir bosishda tayinlanadi, o'rinbosarga xabar ketadi. Jadval tuzishda sinf va o'qituvchi to'qnashuvi tekshiriladi. |
| **Qabul** | Kanban doska: Yangi ariza → Bog'lanildi → Testga yozildi → Test topshirdi → Qabul → Shartnoma → O'qishga keldi. Har bir ariza tarixi saqlanadi. Saytdagi ochiq forma (`/apply`) arizani to'g'ridan-to'g'ri doskaga tushiradi. |

## Dunyo LMS'laridan olingan eng yaxshi amaliyotlar

Kod yoki dizayn ko'chirilmagan. Quyidagi g'oyalar o'zbek maktabi sharoitiga moslab, noldan yozildi.

| G'oya | Qayerdan ilhom | Bu yerda |
|---|---|---|
| Kurs = sinf + fan + o'qituvchi, kurs lentasi | Google Classroom | Har bir kursda "Lenta" (e'lonlar), "Darslar", "Vazifalar", "Jurnal" |
| Mavzular bo'yicha bo'limlar (modullar) | Moodle, Canvas | Bo'lim → darslar (Markdown matn, YouTube video, fayl havolasi) |
| Vazifa topshirish va baholash, izoh bilan | Canvas SpeedGrader | O'qituvchi bir sahifada barcha javoblarni ko'radi, ball + izoh qo'yadi, bir belgi bilan jurnalga yozadi |
| Avtomatik tekshiriladigan test | Moodle Quiz | Variantli savollar, natija darhol, jurnalga avtomatik baho |
| Gradebook | Canvas, PowerSchool | Elektron jurnal: o'quvchi × sana jadvali, o'rtacha ball, 5 ballik tizim |
| Ota-ona kuzatuvchi roli | Canvas Observer, ClassDojo | Alohida ota-ona portali va Telegram xabarnomalari |
| Rollar va huquqlar | Hamma LMS | Direktor, administrator, buxgalter, o'qituvchi, ota-ona, o'quvchi |
| Yaqin muddatlar | Canvas "To Do" | O'quvchi bosh sahifasida bajarilishi kerak bo'lgan vazifalar |

## Rollar

| Rol | Nimalarni qiladi |
|---|---|
| **Direktor** | Hammasi + bitta ekranli boshqaruv paneli: davomat %, oy tushumi va rejasi, qarzdorlik, o'rinbosarsiz darslar, qabul voronkasi, sinflar reytingi |
| **Administrator** | O'quvchilar, sinflar, xodimlar, jadval, o'rinbosar, qabul, e'lonlar |
| **Buxgalter** | To'lov qabul qilish, oylik hisoblash, qarzdorlar, eslatmalar, to'lovlar tarixi |
| **O'qituvchi** | Bugungi darslar, yo'qlama, kurs materiallari, vazifalar, testlar, jurnal, tekshirilmagan ishlar |
| **Ota-ona** | Farzand(lar)i sahifasi, onlayn to'lov, bildirishnomalar, e'lonlar |
| **O'quvchi** | Kurslar, vazifa topshirish, testlar, jadval, baholar |

## Skrinshotlar

| O'rinbosar topish | Ota-ona sahifasi |
|---|---|
| ![](docs/screenshots/orinbosar.png) | ![](docs/screenshots/ota-ona.png) |

| Elektron jurnal | Qarzdorlar | Davomat (telefon) |
|---|---|---|
| ![](docs/screenshots/jurnal.png) | ![](docs/screenshots/qarzdorlar.png) | ![](docs/screenshots/davomat-mobil.png) |

## Ishga tushirish (lokal)

Kerak: Node.js 20+.

```bash
git clone https://github.com/hojimurodbektemirov-ui/maktab-lms.git
cd maktab-lms
cp .env.example .env        # AUTH_SECRET ni o'zgartiring: openssl rand -base64 32
npm install
npx prisma db push          # SQLite bazani yaratadi
npm run db:seed             # demo ma'lumotlar (110 o'quvchi, 13 o'qituvchi, 6 sinf)
npm run dev                 # http://localhost:3000
```

Demo hisoblar (parol: `demo1234`):

| Rol | Telefon |
|---|---|
| Direktor | +998901000001 |
| Administrator | +998901000002 |
| Buxgalter | +998901000003 |
| O'qituvchi | +998901000011 |
| Ota-ona | +998901000100 |
| O'quvchi | +998901000099 |

Demo ma'lumotdagi ism va raqamlar namunaviy.

## Integratsiyalar

### Telegram (ota-onaga darhol xabar)

1. [@BotFather](https://t.me/BotFather) da bot yarating, tokenni `.env` ga yozing: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` (istalgan tasodifiy satr).
2. Webhook o'rnating:
   ```
   https://api.telegram.org/bot<TOKEN>/setWebhook?url=<SAYT>/api/telegram&secret_token=<TELEGRAM_WEBHOOK_SECRET>
   ```
3. Ota-ona ilovada **Profil → Telegram'ni ulash** tugmasini bosadi, bot ochiladi, "Start" bosiladi. Shundan so'ng davomat, baho, vazifa, to'lov va e'lonlar botga ham keladi.

Token bo'lmasa ham tizim ishlaydi: xabarlar ilova ichidagi "Bildirishnomalar" bo'limida saqlanadi.

### Payme

1. [business.payme.uz](https://business.payme.uz) da kassa oching.
2. Kassa sozlamalarida endpoint: `https://<sayt>/api/payme`, hisob maydoni: `student_id`.
3. `.env`: `PAYME_MERCHANT_ID`, `PAYME_KEY` (test paytida test kalit va `PAYME_TEST_MODE="true"`).

Merchant API metodlari to'liq: `CheckPerformTransaction`, `CreateTransaction`, `PerformTransaction`, `CancelTransaction`, `CheckTransaction`, `GetStatement`. 12 soatlik timeout, takroriy so'rovlar va bekor qilish (to'lov bekor bo'lsa balansdan chiqariladi) hisobga olingan. Ishga tushirishdan oldin Payme sandbox testlaridan o'tkazing.

### Click

1. [merchant.click.uz](https://merchant.click.uz) da servis oching.
2. Prepare URL: `https://<sayt>/api/click/prepare`, Complete URL: `https://<sayt>/api/click/complete`.
3. `.env`: `CLICK_SERVICE_ID`, `CLICK_MERCHANT_ID`, `CLICK_SECRET_KEY`.

`merchant_trans_id` sifatida o'quvchi ID ishlatiladi. MD5 imzo tekshiriladi, takroriy to'lov (`-4`), bekor qilingan tranzaksiya (`-9`) va noto'g'ri summa (`-2`) qaytariladi.

### Avtomatik vazifalar (cron)

| Endpoint | Qachon | Nima qiladi |
|---|---|---|
| `GET /api/cron/monthly` | Har oy 1-sana | Barcha faol o'quvchilarga oylik to'lovni hisoblaydi |
| `GET /api/cron/debt-reminders` | Har oy 10-sana | Qarzdorlarning ota-onalariga eslatma |

Sarlavha: `Authorization: Bearer <CRON_SECRET>`. Vercel'da `vercel.json` orqali avtomatik sozlangan; VPS'da `crontab` + `curl` ishlating.

## Internetga bir bosishda chiqarish (Vercel + Neon)

1. Yuqoridagi **Deploy** tugmasini bosing, GitHub bilan Vercel'ga kiring.
2. Vercel repo nusxasini yaratadi va **Neon Postgres** bazasini ulashni taklif qiladi: "Create" ni bosing (bepul tarif yetarli).
3. **Deploy** ni bosing. Birinchi build bazani yaratadi va demo ma'lumotlarni yuklaydi (2-3 daqiqa).
4. Tayyor havolani oching, demo hisoblar kirish sahifasida ko'rinadi.

Haqiqiy foydalanishdan oldin: Vercel'da `AUTH_SECRET` qo'shing, `SEED_DEMO=false` qiling va demo direktor parolini o'zgartiring (shunda demo loginlar kirish sahifasidan yo'qoladi).

## Production'ga chiqarish (qo'lda)

1. `prisma/schema.prisma` da `provider = "postgresql"` qiling va `DATABASE_URL` ni PostgreSQL'ga (Neon, Supabase, o'z serveringiz) ko'rsating.
2. `npx prisma db push` (yoki `prisma migrate deploy`).
3. Demo ma'lumotni **ishlatmang**. Birinchi direktor hisobini yaratish uchun `prisma/seed.ts` dagi namunadan foydalaning yoki bazaga bitta `DIRECTOR` foydalanuvchi qo'shing.
4. `AUTH_SECRET` ni kuchli tasodifiy qiymatga o'zgartiring, `NEXT_PUBLIC_APP_URL` ni domeningizga qo'ying.
5. Vercel: repo'ni ulang, env o'zgaruvchilarni kiriting. VPS: `npm run build && npm start` (PM2 yoki systemd bilan).

## Texnologiyalar

- [Next.js 16](https://nextjs.org) (App Router, Server Actions), React 19, TypeScript
- [Prisma](https://www.prisma.io) ORM: SQLite (dev) / PostgreSQL (prod)
- Tailwind CSS 4, lucide ikonkalari
- `jose` (JWT sessiya, httpOnly cookie), `bcryptjs` (parollar)

Interfeys o'zbek tilida (lotin), PWA manifest bor: telefonda "Bosh ekranga qo'shish" orqali ilova kabi ochiladi.

## Loyiha tuzilmasi

```
prisma/schema.prisma      ma'lumotlar modeli (30 ga yaqin jadval)
prisma/seed.ts            demo ma'lumotlar
src/proxy.ts              kirishni tekshirish (Next 16 "proxy", avvalgi middleware)
src/lib/                  auth, moliya, jadval/o'rinbosar, bildirishnoma, Telegram, Click
src/app/(app)/            ichki sahifalar: dashboard, attendance, schedule, finance,
                          students, classes, teachers, courses, assignments,
                          admissions, announcements, parent, student, profile
src/app/api/              payme, click, telegram, cron
src/app/apply/            ochiq qabul formasi
```

## Keyingi qadamlar (taklif)

- SMS (Eskiz.uz yoki Play Mobile) Telegram'i yo'q ota-onalar uchun
- Fayl yuklash (S3/R2) vazifalar uchun, hozir havola orqali
- Chorak va yillik hisobotlar PDF ko'rinishida, tabel
- O'qituvchi oyligi va maktab xarajatlari (to'liq moliya)
- Bir nechta filial
- Mobil ilova (hozir PWA)
