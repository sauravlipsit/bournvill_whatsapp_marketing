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

## Phase 2 — Backlog (P0 → P2)
- **P0**: Real WhatsApp Business Cloud API integration (Access Token, Phone Number ID, webhook)
- **P0**: 9:00 AM daily cron scheduler for auto birthday/anniversary sending
- **P0**: Festival calendar automation (Diwali, Holi, Christmas, Eid, etc.)
- **P1**: Coupon generator with unique codes, expiry, redeem tracking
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
