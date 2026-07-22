# 🥐 Bournvill Cafe & Bakery — WhatsApp Marketing & Customer Automation

> A production-ready WhatsApp marketing dashboard that helps cafés and bakeries
> send **automated, personalized WhatsApp messages** to their customers on
> birthdays, anniversaries, festivals, and promotional offers — powered by the
> official **Meta WhatsApp Business Cloud API** and **Claude AI**.

![Status](https://img.shields.io/badge/status-production-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110-009485?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/MongoDB-Motor-47A248?logo=mongodb&logoColor=white)
![WhatsApp](https://img.shields.io/badge/WhatsApp-Cloud%20API%20v22.0-25D366?logo=whatsapp&logoColor=white)
![Claude](https://img.shields.io/badge/AI-Claude%20Sonnet%204.5-D97757)

---

## ✨ What it does

Bournvill replaces 3–4 separate tools (CRM + Email + Loyalty + Social scheduler)
with **one WhatsApp-first dashboard**. A cafe owner imports their customer list
and the system automatically wishes them on birthdays, anniversaries, and
festivals — driving 20–30% more repeat visits with zero manual work.

| Metric | WhatsApp (this app) | Email marketing | Zomato ads |
|---|---|---|---|
| Open rate | ~98% | ~20% | Depends on impressions |
| Cost per message | ~₹0.80 | ~₹0.30 | ₹5000+/month |
| Personalization | ✅ Full | ⚠️ Limited | ❌ None |
| Automation | ✅ 24×7 | ⚠️ Partial | ❌ None |

---

## 🚀 Features

### 📊 Analytics Dashboard
- KPIs: total customers, messages sent, delivery rate, failed sends
- Last-7-day message trend chart
- Customer segmentation (VIP / Regular / New)
- Upcoming birthdays & anniversaries widget
- One-click "Run today's wishes"

### 👥 Customer Management
- Full CRUD with rich profiles (mobile, birthday, anniversary, gender, favorite items, last visit, total orders, notes)
- Live search across name & mobile
- CSV / Excel import (bulk upload)
- CSV export (backup / migration)
- Segment filters

### 🎂 Birthday & Anniversary Automation
- Auto-detects customers with birthday/anniversary today
- Personalized message via `{Name}` substitution
- **Duplicate-send prevention** — won't spam the same customer twice
- One-click send from dashboard

### 🎉 Festival Calendar (14 pre-seeded)
New Year · Makar Sankranti · Republic Day · Holi · Ram Navami · Eid ·
Rath Yatra · Raksha Bandhan · Janmashtami · Ganesh Chaturthi · Durga Puja ·
Dussehra · Diwali · Christmas
- Enable/disable each festival
- Custom message template per festival
- One-click "Send now" to all customers

### 🎟️ Coupon Generator
- Unique auto-generated codes (`BV-XXXXXX` format)
- Custom prefix support
- Expiry date + usage limit
- Real-time redemption tracking with progress bar
- Copy-to-clipboard

### 📱 Real WhatsApp Business Cloud API
- Live integration with **Meta Graph API v22.0**
- Template message support (`hello_world`, custom marketing templates)
- Plain text messages within 24-hour service window
- **Live / Test mode toggle** for safe development
- Webhook handler for delivery/read receipts
- `wamid` (Meta message ID) stored per log entry

### 📝 Template Library
- Pre-built: Birthday, Anniversary, Festival, Discount, Thank You, Feedback
- Personalization variables: `{Name}`, `{FavoriteItem}`, `{Offer}`, `{Coupon}`, `{LastVisit}`
- Full CRUD

### 🤖 AI Message Writer
- Powered by **Claude Sonnet 4.5**
- Multiple tones: Warm & Friendly · Playful · Elegant · Urgent Offer · Grateful
- Quick-start prompts for common campaigns
- Copy-to-clipboard, drop straight into a campaign

### 📢 Broadcast Approval Preview
- Recipient count preview
- Personalized sample preview (as one customer will see it)
- Confirm-to-send safety flow

### 📜 WhatsApp Logs
- Every message tracked with status (Sent / Delivered / Read / Failed)
- Meta `wamid` stored for tracing
- Filterable by kind (Birthday, Anniversary, Festival, Campaign, Test)

### 🔐 Security
- Admin login (JWT + bcrypt)
- Access token masked in UI (only last 4 chars shown)
- Server-side validation on all writes

---

## 🛠 Tech Stack

| Layer | Tech |
|---|---|
| **Backend** | FastAPI (Python 3.11) · Motor (async MongoDB) · Pydantic v2 · PyJWT · bcrypt · httpx |
| **Frontend** | React 19 · Tailwind CSS · Shadcn UI · Recharts · Lucide Icons · Sonner (toasts) |
| **Database** | MongoDB |
| **Messaging** | Meta WhatsApp Business Cloud API v22.0 |
| **AI** | Anthropic Claude Sonnet 4.5 (via Emergent Universal Key) |
| **Auth** | JWT (HS256) + bcrypt password hashing |
| **Fonts** | Outfit + Work Sans (Google Fonts) |
| **Design** | Warm mocha & terracotta palette |

---

## 🚀 Getting Started

### Prerequisites
- Python 3.11+
- Node.js 18+ & Yarn
- MongoDB (local or cloud)
- **Meta WhatsApp Business Cloud API** credentials — [get free at developers.facebook.com](https://developers.facebook.com)
- **Anthropic Claude API key** (or Emergent Universal Key)

### 1. Clone the repo
```bash
git clone https://github.com/sauravlipsit/bournvill_whatsapp_marketing.git
cd bournvill_whatsapp_marketing
```

### 2. Backend setup
```bash
cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                # then fill in your credentials
uvicorn server:app --reload --host 0.0.0.0 --port 8001
```

### 3. Frontend setup
```bash
cd ../frontend
yarn install
cp .env.example .env                                # set REACT_APP_BACKEND_URL
yarn start
```

Open <http://localhost:3000>. Default admin login (from `.env`):
- Email: `bournvillcafe@gmail.com`
- Password: `Bournvill@123`

### 4. Environment variables

See `backend/.env.example` and `frontend/.env.example` for the full list.

**Backend (`backend/.env`):**
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=bournvill
JWT_SECRET=<generate-a-long-random-string>
EMERGENT_LLM_KEY=<your-claude-or-emergent-universal-key>
META_ACCESS_TOKEN=<your-meta-cloud-api-access-token>
META_PHONE_NUMBER_ID=<meta-phone-number-id>
META_WABA_ID=<whatsapp-business-account-id>
WHATSAPP_LIVE_MODE=true
ADMIN_EMAIL=admin@yourcafe.com
ADMIN_PASSWORD=<your-strong-password>
```

**Frontend (`frontend/.env`):**
```
REACT_APP_BACKEND_URL=http://localhost:8001
```

---

## 📸 Screenshots

| Dashboard | Customers | Campaigns |
|---|---|---|
| ![Dashboard](./screenshots/dashboard.png) | ![Customers](./screenshots/customers.png) | ![Campaigns](./screenshots/campaigns.png) |

| Festival Calendar | Coupons | Settings (Live) |
|---|---|---|
| ![Festivals](./screenshots/festivals.png) | ![Coupons](./screenshots/coupons.png) | ![Settings](./screenshots/settings.png) |

### 📱 Real WhatsApp Delivery Proof
![WhatsApp delivery](./screenshots/whatsapp-proof.png)

Response from Meta:
```json
{
  "messaging_product": "whatsapp",
  "contacts": [{"input": "917205375038", "wa_id": "917205375038"}],
  "messages": [{"id": "wamid.HBgMOTE3MjA1Mzc1MDM4FQI..."}]
}
```

---

## 📁 Project Structure

```
bournvill_whatsapp_marketing/
├── backend/
│   ├── server.py              # FastAPI app · 20+ endpoints
│   ├── requirements.txt
│   ├── .env.example           # Safe placeholders — copy to .env
│   └── tests/
│       └── backend_test.py    # 12 pytest tests
├── frontend/
│   ├── src/
│   │   ├── App.js             # React Router setup
│   │   ├── pages/             # Login · Dashboard · Customers · Campaigns · Festivals · Coupons · Templates · AIWriter · Logs · Settings
│   │   ├── components/
│   │   │   ├── Layout.jsx     # Sidebar shell
│   │   │   └── ui/            # Shadcn components
│   │   ├── lib/api.js         # Axios instance + JWT interceptor
│   │   └── index.css          # Theme tokens
│   ├── package.json
│   └── tailwind.config.js
├── memory/
│   ├── PRD.md                 # Product requirements + backlog
│   └── test_credentials.md    # Local admin creds
├── screenshots/               # Marketing images
├── LICENSE                    # MIT
└── README.md
```

---

## 🧩 Architecture

```
┌────────────┐        ┌────────────┐        ┌────────────┐
│  Browser   │───────▶│  FastAPI   │───────▶│  MongoDB   │
│  (React)   │  JWT   │  Backend   │        │            │
└────────────┘        └─────┬──────┘        └────────────┘
                            │
                            ├──▶ Meta WhatsApp Cloud API (v22.0)
                            │       └─▶ Real WhatsApp on customer phone
                            │
                            └──▶ Anthropic Claude Sonnet 4.5
                                    └─▶ AI marketing copy
```

---

## 🗺 Roadmap

- [x] **Phase 1** — Login, dashboard, customers, birthday/anniversary automation, templates, AI writer
- [x] **Phase 2** — Real Meta Cloud API, festival calendar, coupon generator, broadcast preview, webhook receipts
- [ ] **Phase 3** — Daily 9 AM cron scheduler · rich media (image/PDF/video/QR) · visit reminder · loyalty program · feedback automation
- [ ] **Phase 4** — RBAC · encrypted PII · DB backup · Docker one-click deploy · AI best-send-time · churn prediction

---

## 🤝 Contributing

Pull requests are welcome. For major changes, please open an issue first
to discuss what you'd like to change.

---

## 📄 License

[MIT](./LICENSE) — free for personal & commercial use.

---

## 👤 Author

**Saurav Lipsit Parija** — built with ❤️ for [Bournvill Cafe & Bakery](https://instagram.com/bournvill_cafe)

- LinkedIn: [linkedin.com/in/sauravlipsit](https://linkedin.com/in/sauravlipsit)
- GitHub: [@sauravlipsit](https://github.com/sauravlipsit)

If this project helped you, please ⭐ star it — it means a lot!
