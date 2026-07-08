from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
from datetime import datetime, timezone, date, timedelta
from pathlib import Path
import os, uuid, logging, jwt, bcrypt, csv, io
import pandas as pd

from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
EMERGENT_LLM_KEY = os.environ['EMERGENT_LLM_KEY']
ADMIN_EMAIL = os.environ['ADMIN_EMAIL']
ADMIN_PASSWORD = os.environ['ADMIN_PASSWORD']

app = FastAPI(title="Bournvill Cafe WhatsApp Marketing")
api = APIRouter(prefix="/api")
security = HTTPBearer()


class LoginIn(BaseModel):
    email: str
    password: str


class Customer(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    mobile: str
    birthday: Optional[str] = None
    anniversary: Optional[str] = None
    gender: Optional[str] = None
    favorite_items: Optional[str] = ""
    last_visit: Optional[str] = None
    total_orders: int = 0
    customer_type: Literal["Regular", "VIP", "New"] = "New"
    notes: Optional[str] = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class CustomerIn(BaseModel):
    name: str
    mobile: str
    birthday: Optional[str] = None
    anniversary: Optional[str] = None
    gender: Optional[str] = None
    favorite_items: Optional[str] = ""
    last_visit: Optional[str] = None
    total_orders: int = 0
    customer_type: Literal["Regular", "VIP", "New"] = "New"
    notes: Optional[str] = ""


class Template(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    category: str
    body: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class TemplateIn(BaseModel):
    name: str
    category: str
    body: str


class Campaign(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    template_id: Optional[str] = None
    message: str
    audience: Literal["All", "Regular", "VIP", "New"] = "All"
    scheduled_at: Optional[str] = None
    status: Literal["Draft", "Scheduled", "Sent"] = "Draft"
    sent_count: int = 0
    delivered_count: int = 0
    failed_count: int = 0
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class CampaignIn(BaseModel):
    name: str
    template_id: Optional[str] = None
    message: str
    audience: Literal["All", "Regular", "VIP", "New"] = "All"
    scheduled_at: Optional[str] = None


class MessageLog(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str
    customer_name: str
    mobile: str
    message: str
    kind: str
    status: Literal["Sent", "Delivered", "Failed"] = "Sent"
    campaign_id: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class AIWriteIn(BaseModel):
    prompt: str
    tone: Optional[str] = "Warm & Friendly"


def make_token(email: str) -> str:
    return jwt.encode(
        {"sub": email, "exp": datetime.now(timezone.utc) + timedelta(days=7)},
        JWT_SECRET, algorithm="HS256"
    )


def get_user(cred: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(cred.credentials, JWT_SECRET, algorithms=["HS256"])
        return payload["sub"]
    except Exception:
        raise HTTPException(401, "Invalid or expired token")


def personalize(body: str, c: dict) -> str:
    return (body
        .replace("{Name}", c.get("name", ""))
        .replace("{Birthday}", c.get("birthday") or "")
        .replace("{FavoriteItem}", c.get("favorite_items") or "our menu")
        .replace("{LastVisit}", c.get("last_visit") or "")
        .replace("{Offer}", "20% OFF")
        .replace("{Coupon}", f"BV{uuid.uuid4().hex[:4].upper()}"))


async def mock_send_whatsapp(customer: dict, message: str, kind: str, campaign_id: Optional[str] = None):
    import random
    r = random.random()
    status = "Delivered" if r < 0.9 else ("Failed" if r < 0.95 else "Sent")
    log = MessageLog(
        customer_id=customer["id"], customer_name=customer["name"], mobile=customer["mobile"],
        message=message, kind=kind, status=status, campaign_id=campaign_id,
    )
    await db.logs.insert_one(log.model_dump())
    return status


@api.post("/auth/login")
async def login(inp: LoginIn):
    admin = await db.admins.find_one({"email": inp.email})
    if not admin or not bcrypt.checkpw(inp.password.encode(), admin["password_hash"].encode()):
        raise HTTPException(401, "Invalid credentials")
    return {"token": make_token(inp.email), "email": inp.email}


@api.get("/auth/me")
async def me(user: str = Depends(get_user)):
    return {"email": user}


@api.get("/customers")
async def list_customers(q: str = "", user: str = Depends(get_user)):
    query = {}
    if q:
        query = {"$or": [
            {"name": {"$regex": q, "$options": "i"}},
            {"mobile": {"$regex": q, "$options": "i"}},
        ]}
    return await db.customers.find(query, {"_id": 0}).sort("created_at", -1).to_list(2000)


@api.post("/customers")
async def add_customer(inp: CustomerIn, user: str = Depends(get_user)):
    c = Customer(**inp.model_dump())
    await db.customers.insert_one(c.model_dump())
    return c


@api.put("/customers/{cid}")
async def update_customer(cid: str, inp: CustomerIn, user: str = Depends(get_user)):
    res = await db.customers.update_one({"id": cid}, {"$set": inp.model_dump()})
    if res.matched_count == 0:
        raise HTTPException(404, "Customer not found")
    return {"ok": True}


@api.delete("/customers/{cid}")
async def delete_customer(cid: str, user: str = Depends(get_user)):
    await db.customers.delete_one({"id": cid})
    return {"ok": True}


@api.get("/customers/export")
async def export_customers(user: str = Depends(get_user)):
    docs = await db.customers.find({}, {"_id": 0}).to_list(5000)
    output = io.StringIO()
    fields = ["name", "mobile", "birthday", "anniversary", "gender",
              "favorite_items", "last_visit", "total_orders", "customer_type", "notes"]
    writer = csv.DictWriter(output, fieldnames=fields)
    writer.writeheader()
    for d in docs:
        writer.writerow({k: d.get(k, "") for k in fields})
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=bournvill_customers.csv"},
    )


@api.post("/customers/import")
async def import_customers(file: UploadFile = File(...), user: str = Depends(get_user)):
    content = await file.read()
    name = (file.filename or "").lower()
    try:
        if name.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(content))
        elif name.endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(content))
        else:
            raise HTTPException(400, "Unsupported file. Use CSV or Excel.")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(400, f"Failed to parse: {e}")

    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]
    inserted = 0
    for _, row in df.iterrows():
        data = {
            "name": str(row.get("name", "")).strip(),
            "mobile": str(row.get("mobile", "")).strip(),
            "birthday": (str(row.get("birthday", "")) or "").strip() or None,
            "anniversary": (str(row.get("anniversary", "")) or "").strip() or None,
            "gender": (str(row.get("gender", "")) or "").strip() or None,
            "favorite_items": (str(row.get("favorite_items", "")) or "").strip(),
            "last_visit": (str(row.get("last_visit", "")) or "").strip() or None,
            "total_orders": int(row.get("total_orders", 0) or 0),
            "customer_type": (str(row.get("customer_type", "New")) or "New").strip() or "New",
            "notes": (str(row.get("notes", "")) or "").strip(),
        }
        if not data["name"] or not data["mobile"] or data["name"] == "nan":
            continue
        c = Customer(**data)
        await db.customers.insert_one(c.model_dump())
        inserted += 1
    return {"inserted": inserted}


@api.get("/templates")
async def list_templates(user: str = Depends(get_user)):
    return await db.templates.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/templates")
async def add_template(inp: TemplateIn, user: str = Depends(get_user)):
    t = Template(**inp.model_dump())
    await db.templates.insert_one(t.model_dump())
    return t


@api.put("/templates/{tid}")
async def upd_template(tid: str, inp: TemplateIn, user: str = Depends(get_user)):
    await db.templates.update_one({"id": tid}, {"$set": inp.model_dump()})
    return {"ok": True}


@api.delete("/templates/{tid}")
async def del_template(tid: str, user: str = Depends(get_user)):
    await db.templates.delete_one({"id": tid})
    return {"ok": True}


@api.get("/campaigns")
async def list_campaigns(user: str = Depends(get_user)):
    return await db.campaigns.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/campaigns")
async def add_campaign(inp: CampaignIn, user: str = Depends(get_user)):
    c = Campaign(**inp.model_dump())
    if inp.scheduled_at:
        c.status = "Scheduled"
    await db.campaigns.insert_one(c.model_dump())
    return c


@api.post("/campaigns/{cid}/send")
async def send_campaign(cid: str, user: str = Depends(get_user)):
    camp = await db.campaigns.find_one({"id": cid}, {"_id": 0})
    if not camp:
        raise HTTPException(404, "Campaign not found")
    q = {} if camp["audience"] == "All" else {"customer_type": camp["audience"]}
    customers = await db.customers.find(q, {"_id": 0}).to_list(5000)
    sent = delivered = failed = 0
    for cust in customers:
        msg = personalize(camp["message"], cust)
        st = await mock_send_whatsapp(cust, msg, "Campaign", campaign_id=cid)
        sent += 1
        if st == "Delivered": delivered += 1
        elif st == "Failed": failed += 1
    await db.campaigns.update_one({"id": cid}, {"$set": {
        "status": "Sent", "sent_count": sent, "delivered_count": delivered, "failed_count": failed,
    }})
    return {"sent": sent, "delivered": delivered, "failed": failed}


@api.delete("/campaigns/{cid}")
async def del_campaign(cid: str, user: str = Depends(get_user)):
    await db.campaigns.delete_one({"id": cid})
    return {"ok": True}


@api.get("/logs")
async def list_logs(limit: int = 200, user: str = Depends(get_user)):
    return await db.logs.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)


def _match_mmdd(iso_date: Optional[str], today: date) -> bool:
    if not iso_date: return False
    try:
        d = datetime.fromisoformat(iso_date).date()
        return d.month == today.month and d.day == today.day
    except Exception:
        return False


def _upcoming(iso_date: Optional[str], today: date, days: int) -> bool:
    if not iso_date: return False
    try:
        d = datetime.fromisoformat(iso_date).date()
        this_year = d.replace(year=today.year)
        if this_year < today:
            this_year = d.replace(year=today.year + 1)
        return 0 <= (this_year - today).days <= days
    except Exception:
        return False


@api.get("/automation/today")
async def automation_today(user: str = Depends(get_user)):
    today = date.today()
    customers = await db.customers.find({}, {"_id": 0}).to_list(5000)
    bdays = [c for c in customers if _match_mmdd(c.get("birthday"), today)]
    anniv = [c for c in customers if _match_mmdd(c.get("anniversary"), today)]
    return {"birthdays": bdays, "anniversaries": anniv, "date": today.isoformat()}


@api.get("/automation/upcoming")
async def automation_upcoming(days: int = 7, user: str = Depends(get_user)):
    today = date.today()
    customers = await db.customers.find({}, {"_id": 0}).to_list(5000)
    bdays = [c for c in customers if _upcoming(c.get("birthday"), today, days)]
    anniv = [c for c in customers if _upcoming(c.get("anniversary"), today, days)]
    return {"birthdays": bdays, "anniversaries": anniv}


BIRTHDAY_MSG = ("🎂 Happy Birthday {Name}!\n\nThe entire Bournvill Cafe & Bakery family wishes "
                "you a wonderful year ahead.\n\nVisit us today and enjoy a FREE Brownie with any "
                "order above ₹499.\n\nHave a delicious day ❤️")
ANNIV_MSG = ("❤️ Happy Anniversary {Name}!\n\nCelebrate your special day with us.\n\n"
             "Enjoy Flat 20% OFF on cakes today.\n\nWe wish you many happy years together.")


@api.post("/automation/run")
async def automation_run(user: str = Depends(get_user)):
    today = date.today()
    customers = await db.customers.find({}, {"_id": 0}).to_list(5000)
    bdays = [c for c in customers if _match_mmdd(c.get("birthday"), today)]
    anniv = [c for c in customers if _match_mmdd(c.get("anniversary"), today)]

    async def already_sent(cid: str, kind: str) -> bool:
        cnt = await db.logs.count_documents({
            "customer_id": cid, "kind": kind,
            "created_at": {"$gte": today.isoformat()},
        })
        return cnt > 0

    sent_b = sent_a = 0
    for c in bdays:
        if await already_sent(c["id"], "Birthday"): continue
        await mock_send_whatsapp(c, personalize(BIRTHDAY_MSG, c), "Birthday")
        sent_b += 1
    for c in anniv:
        if await already_sent(c["id"], "Anniversary"): continue
        await mock_send_whatsapp(c, personalize(ANNIV_MSG, c), "Anniversary")
        sent_a += 1
    return {"birthday_sent": sent_b, "anniversary_sent": sent_a}


@api.get("/analytics")
async def analytics(user: str = Depends(get_user)):
    total_customers = await db.customers.count_documents({})
    total_logs = await db.logs.count_documents({})
    delivered = await db.logs.count_documents({"status": "Delivered"})
    failed = await db.logs.count_documents({"status": "Failed"})
    campaigns_count = await db.campaigns.count_documents({})
    vip = await db.customers.count_documents({"customer_type": "VIP"})
    regular = await db.customers.count_documents({"customer_type": "Regular"})
    new_c = await db.customers.count_documents({"customer_type": "New"})

    trend = []
    for i in range(6, -1, -1):
        d0 = (date.today() - timedelta(days=i)).isoformat()
        d1 = (date.today() - timedelta(days=i - 1)).isoformat()
        cnt = await db.logs.count_documents({"created_at": {"$gte": d0, "$lt": d1}})
        trend.append({"day": d0[-5:], "count": cnt})

    return {
        "total_customers": total_customers,
        "messages_sent": total_logs,
        "delivered": delivered,
        "failed": failed,
        "campaigns": campaigns_count,
        "delivery_rate": round((delivered / total_logs * 100), 1) if total_logs else 0,
        "segments": {"VIP": vip, "Regular": regular, "New": new_c},
        "trend": trend,
    }


@api.post("/ai/write")
async def ai_write(inp: AIWriteIn, user: str = Depends(get_user)):
    system = (
        "You are a marketing copywriter for Bournvill Cafe & Bakery, an artisan cafe in India. "
        "Write short, punchy WhatsApp promotional messages (max 90 words). Include ONE emoji at the "
        "start, use {Name} placeholder where a customer name fits, a clear call-to-action, and a coupon "
        "code when relevant. Never use hashtags. Match the requested tone."
    )
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"ai-write-{uuid.uuid4()}",
        system_message=system,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    prompt = f"Tone: {inp.tone}\nBrief: {inp.prompt}\n\nWrite the WhatsApp message now."
    try:
        reply = await chat.send_message(UserMessage(text=prompt))
        return {"message": str(reply).strip()}
    except Exception as e:
        logging.exception("AI write failed")
        raise HTTPException(500, f"AI error: {e}")


async def seed():
    if await db.admins.count_documents({}) == 0:
        pw = bcrypt.hashpw(ADMIN_PASSWORD.encode(), bcrypt.gensalt()).decode()
        await db.admins.insert_one({"email": ADMIN_EMAIL, "password_hash": pw})
        logging.info("Seeded admin: %s", ADMIN_EMAIL)

    if await db.templates.count_documents({}) == 0:
        seeds = [
            ("Birthday Classic", "Birthday", BIRTHDAY_MSG),
            ("Anniversary Love", "Anniversary", ANNIV_MSG),
            ("Diwali Delight", "Festival",
             "✨ Happy Diwali {Name}!\n\nMay your life be filled with sweetness and happiness. "
             "Celebrate with Bournvill Cafe & Bakery.\n\nUse code DIWALI20 and enjoy 20% OFF."),
            ("Weekend Offer", "Discount",
             "🎉 Hello {Name}! This weekend, grab a coffee + croissant combo for just ₹199 at Bournvill. "
             "Show this message to redeem."),
            ("Thank You", "ThankYou",
             "🙏 Thank you {Name} for visiting Bournvill Cafe & Bakery. We loved having you. "
             "Come back soon — your next brownie is on us!"),
            ("Feedback Nudge", "Feedback",
             "☕ Hey {Name}, how was your recent visit to Bournvill? Reply 1-5 and help us serve you better."),
        ]
        for n, cat, body in seeds:
            await db.templates.insert_one(Template(name=n, category=cat, body=body).model_dump())

    if await db.customers.count_documents({}) == 0:
        today = date.today()
        samples = [
            ("Aarav Sharma", "+919812345601", today.isoformat(), None, "Male", "Cappuccino, Brownie", "VIP", 42),
            ("Priya Nair", "+919812345602", f"1996-{today.month:02d}-{today.day:02d}", None, "Female", "Red Velvet Cake", "VIP", 31),
            ("Rohan Mehta", "+919812345603", "1995-04-12", "2020-11-14", "Male", "Cold Coffee", "Regular", 15),
            ("Sneha Kulkarni", "+919812345604", (today + timedelta(days=3)).isoformat(), None, "Female", "Blueberry Muffin", "Regular", 8),
            ("Kabir Khan", "+919812345605", "1990-07-22", None, "Male", "Chocolate Truffle", "New", 2),
            ("Ishita Verma", "+919812345606", "1993-02-14", today.isoformat(), "Female", "Tiramisu", "VIP", 24),
            ("Aditya Roy", "+919812345607", "1988-12-01", None, "Male", "Espresso", "Regular", 12),
            ("Meera Iyer", "+919812345608", (today + timedelta(days=8)).isoformat(), None, "Female", "Croissant", "New", 3),
        ]
        for n, m, b, a, g, fav, ct, orders in samples:
            c = Customer(name=n, mobile=m, birthday=b, anniversary=a, gender=g,
                         favorite_items=fav, customer_type=ct, total_orders=orders,
                         last_visit=(today - timedelta(days=orders % 30)).isoformat())
            await db.customers.insert_one(c.model_dump())


app.include_router(api)
app.add_middleware(
    CORSMiddleware, allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"], allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("startup")
async def _startup():
    await seed()


@app.on_event("shutdown")
async def _shutdown():
    client.close()
