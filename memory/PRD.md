# Bournvill Cafe & Bakery — WhatsApp Marketing & Customer Automation

## Original Problem Statement
Build a WhatsApp marketing automation dashboard for Bournvill Cafe & Bakery covering customer management, birthday/anniversary/festival automation, campaigns, templates, WhatsApp API integration, analytics, and AI features. Delivered in phases.

## Phase 1 (2026-02) — SHIPPED
- Admin login (JWT) — admin seeded from env (bournvillcafe@gmail.com)
- Modern sidebar dashboard with warm cafe/bakery aesthetic (Mocha / Cream / Terracotta)
- Analytics: KPIs, 7-day message trend, customer segments, delivery rate
- Customer Management: CRUD, search, CSV/Excel import, CSV export
- Templates library (Birthday, Anniversary, Festival, Discount, ThankYou, Feedback seeds)
- Campaigns: create + send (mocked WhatsApp) + logs; audience segmentation
- Birthday / Anniversary automation (one-click "Run today's wishes") with duplicate prevention
- WhatsApp Logs view (mocked sends, Delivered/Failed/Sent statuses)
- AI Promotional Message Writer (Claude Sonnet 4.5 via Emergent Universal Key)

## Phase 2 (2026-02) — SHIPPED
- **REAL WhatsApp Business Cloud API integration** (Meta Graph API v22.0) — verified working with real `wamid` message IDs; user's number `+917205375038` receives real WhatsApp messages
- Settings → WhatsApp Config page: masked access token, edit credentials, Live/Test mode toggle, Send test message
- Festival Calendar with 14 seeded festivals (New Year, Sankranti, Republic Day, Holi, Ram Navami, Eid, Rath Yatra, Raksha Bandhan, Janmashtami, Ganesh Chaturthi, Durga Puja, Dussehra, Diwali, Christmas) — enable/disable + one-click send to all customers
- Coupon Generator: unique codes with prefix, expiry, usage limit, redeem tracking, progress bar
- Broadcast Approval Preview: recipient count + personalized sample preview modal before any bulk send
- Webhook handler at `/api/webhooks/whatsapp` for delivery/read receipts (updates provider_message_id → status)

## Phase 3 — Backlog (P0 → P2)
- **P0**: Business verification with Meta (upload GST) → unlock unlimited recipients (currently only +917205375038 verified in Meta sandbox)
- **P0**: Get promotional templates approved in WhatsApp Manager (birthday_wish, anniversary_wish, diwali_offer, weekend_offer, feedback_nudge)
- **P0**: Swap 24-hour temporary access token → permanent System User token
- **P0**: 9:00 AM daily cron scheduler for auto birthday/anniversary/festival sending
- **P1**: Rich media messages (images, PDFs, videos, QR codes, buttons)
- **P1**: Visit reminder ("we miss you" 30-day inactive)
- **P1**: Feedback automation (2-3 hrs after order)
- **P1**: Loyalty program (Buy 9 coffees, get 10th free)
- **P1**: Recurring schedules (daily/weekly/monthly/yearly)
- **P2**: RBAC + audit log
- **P2**: Encrypted PII + DB backup
- **P2**: Docker one-click deploy
- **P2**: AI: best send time, churn prediction, personalized offers
- **P2**: Broadcast approval preview with estimated recipient count

## Tech
FastAPI + MongoDB + React 19 (CRA + Tailwind + Shadcn) · Claude Sonnet 4.5 via Emergent Universal Key
