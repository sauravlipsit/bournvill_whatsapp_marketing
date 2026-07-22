from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse, PlainTextResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from typing import Optional, Literal
from datetime import datetime, timezone, date, timedelta
from pathlib import Path
import os, uuid, logging, jwt, bcrypt, csv, io, httpx, random, string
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

META_ACCESS_TOKEN = os.environ.get('META_ACCESS_TOKEN', '')
META_PHONE_NUMBER_ID = os.environ.get('META_PHONE_NUMBER_ID', '')
META_WABA_ID = os.environ.get('META_WABA_ID', '')
WHATSAPP_LIVE_MODE = os.environ.get('WHATSAPP_LIVE_MODE', 'false').lower() == 'true'
WEBHOOK_VERIFY_TOKEN = os.environ.get('WEBHOOK_VERIFY_TOKEN', 'bournvill_webhook_2026')

app = FastAPI(title="Bournvill Cafe WhatsApp Marketing")
api = APIRouter(prefix="/api")
security = HTTPBearer()

log = logging.getLogger("bournvill")


# ---------- Models ----------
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
    status: Literal["Sent", "Delivered", "Failed", "Read"] = "Sent"
    campaign_id: Optional[str] = None
    provider_message_id: Optional[str] = None
    error: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class AIWriteIn(BaseModel):
    prompt: str
    tone: Optional[str] = "Warm & Friendly"


class WhatsAppConfig(BaseModel):
    access_token: str = ""
    phone_number_id: str = ""
    waba_id: str = ""
    live_mode: bool = False
    default_template: str = "hello_world"
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class Festival(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    date: str
    message: str
    enabled: bool = True
    icon: str = "sparkles"
    last_run: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class FestivalIn(BaseModel):
    name: str
    date: str
    message: str
    enabled: bool = True
    icon: str = "sparkles"


class Coupon(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    code: str
    label: str
    discount: str
    expiry: str
    usage_limit: int = 100
    used: int = 0
    active: bool = True
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class CouponIn(BaseModel):
    label: str
    discount: str
    expiry: str
    prefix: Optional[str] = "BV"
    usage_limit: int = 100


class TestSendIn(BaseModel):
    mobile: str
    template_name: Optional[str] = "hello_world"


# ---------- Helpers ----------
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


def clean_mobile(mobile: str) -> str:
    return "".join(ch for ch in mobile if ch.isdigit())


async def get_whatsapp_config() -> dict:
    cfg = await db.whatsapp_config.find_one({"_id": "singleton"}, {"_id": 0})
    if not cfg:
        cfg = {
            "access_token": META_ACCESS_TOKEN,
            "phone_number_id": META_PHONE_NUMBER_ID,
            "waba_id": META_WABA_ID,
            "live_mode": WHATSAPP_LIVE_MODE,
            "default_template": "hello_world",
        }
    return cfg


async def send_meta_whatsapp(to_mobile: str, text_body: Optional[str] = None,
                              template_name: Optional[str] = None,
                              template_params: Optional[list] = None) -> dict:
    cfg = await get_whatsapp_config()
    if not cfg.get("access_token") or not cfg.get("phone_number_id"):
        return {"ok": False, "error": "WhatsApp not configured"}

    url = f"https://graph.facebook.com/v22.0/{cfg['phone_number_id']}/messages"
    headers = {
        "Authorization": f"Bearer {cfg['access_token']}",
        "Content-Type": "application/json",
    }
    to_clean = clean_mobile(to_mobile)

    if template_name:
        payload = {
            "messaging_product": "whatsapp",
            "to": to_clean,
            "type": "template",
            "template": {
                "name": template_name,
                "language": {"code": "en_US"},
            },
        }
        if template_params:
            payload["template"]["components"] = [{
                "type": "body",
                "parameters": [{"type": "text", "text": p} for p in template_params],
            }]
    else:
        payload = {
            "messaging_product": "whatsapp",
            "to": to_clean,
            "type": "text",
            "text": {"body": text_body or ""},
        }

    try:
        async with httpx.AsyncClient(timeout=20.0) as h:
            r = await h.post(url, headers=headers, json=payload)
        if r.status_code == 200:
            data = r.json()
            mid = data.get("messages", [{}])[0].get("id")
            return {"ok": True, "message_id": mid, "response": data}
        else:
            err = r.text
            log.warning("Meta API error %s: %s", r.status_code, err)
            return {"ok": False, "error": err, "status_code": r.status_code}
    except Exception as e:
        log.exception("send_meta_whatsapp exception")
        return {"ok": False, "error": str(e)}


async def send_whatsapp(customer: dict, message: str, kind: str,
                         campaign_id: Optional[str] = None,
                         use_template: Optional[str] = None) -> str:
    """Send a WhatsApp message and log it. Returns status."""
    cfg = await get_whatsapp_config()
    log_entry = MessageLog(
        customer_id=customer["id"],
        customer_name=customer["name"],
        mobile=customer["mobile"],
        message=message,
        kind=kind,
        status="Sent",
        campaign_id=campaign_id,
    )

    if cfg.get("live_mode") and cfg.get("access_token"):
        if use_template:
            first_name = (customer.get("name") or "").split()[0] or "Friend"
            result = await send_meta_whatsapp(
                customer["mobile"],
                template_name=use_template,
                template_params=[first_name],
            )
        else:
            result = await send_meta_whatsapp(customer["mobile"], text_body=message)
        if result["ok"]:
            log_entry.status = "Sent"
            log_entry.provider_message_id = result.get("message_id")
        else:
            log_entry.status = "Failed"
            log_entry.error = str(result.get("error", ""))[:500]
    else:
        # Mock mode: 90% Delivered, 5% Failed, 5% Sent
        r = random.random()
        log_entry.status = "Delivered" if r < 0.9 else ("Failed" if r < 0.95 else "Sent")

    await db.logs.insert_one(log_entry.model_dump())
    return log_entry.status


# ---------- Auth ----------
@api.post("/auth/login")
async def login(inp: LoginIn):
    admin = await db.admins.find_one({"email": inp.email})
    if not admin or not bcrypt.checkpw(inp.password.encode(), admin["password_hash"].encode()):
        raise HTTPException(401, "Invalid credentials")
    return {"token": make_token(inp.email), "email": inp.email}


@api.get("/auth/me")
async def me(user: str = Depends(get_user)):
    return {"email": user}


# ---------- Customers ----------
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


# ---------- Templates ----------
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


# ---------- Campaigns ----------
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


@api.get("/campaigns/{cid}/preview")
async def preview_campaign(cid: str, user: str = Depends(get_user)):
    camp = await db.campaigns.find_one({"id": cid}, {"_id": 0})
    if not camp:
        raise HTTPException(404, "Campaign not found")
    q = {} if camp["audience"] == "All" else {"customer_type": camp["audience"]}
    recipients = await db.customers.find(q, {"_id": 0}).to_list(5000)
    sample = recipients[0] if recipients else {"name": "Sample Customer",
                                                 "mobile": "+91XXXXXXXXXX", "favorite_items": "coffee"}
    return {
        "recipient_count": len(recipients),
        "audience": camp["audience"],
        "sample_preview": personalize(camp["message"], sample),
        "sample_recipient": sample.get("name", ""),
    }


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
        st = await send_whatsapp(cust, msg, "Campaign", campaign_id=cid)
        sent += 1
        if st in ("Delivered", "Read"):
            delivered += 1
        elif st == "Failed":
            failed += 1
    await db.campaigns.update_one({"id": cid}, {"$set": {
        "status": "Sent", "sent_count": sent,
        "delivered_count": delivered, "failed_count": failed,
    }})
    return {"sent": sent, "delivered": delivered, "failed": failed}


@api.delete("/campaigns/{cid}")
async def del_campaign(cid: str, user: str = Depends(get_user)):
    await db.campaigns.delete_one({"id": cid})
    return {"ok": True}


# ---------- Logs ----------
@api.get("/logs")
async def list_logs(limit: int = 200, user: str = Depends(get_user)):
    return await db.logs.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)


# ---------- Birthday / Anniversary automation ----------
def _match_mmdd(iso_date: Optional[str], today: date) -> bool:
    if not iso_date:
        return False
    try:
        d = datetime.fromisoformat(iso_date).date()
        return d.month == today.month and d.day == today.day
    except Exception:
        return False


def _upcoming(iso_date: Optional[str], today: date, days: int) -> bool:
    if not iso_date:
        return False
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
        if await already_sent(c["id"], "Birthday"):
            continue
        await send_whatsapp(c, personalize(BIRTHDAY_MSG, c), "Birthday")
        sent_b += 1
    for c in anniv:
        if await already_sent(c["id"], "Anniversary"):
            continue
        await send_whatsapp(c, personalize(ANNIV_MSG, c), "Anniversary")
        sent_a += 1
    return {"birthday_sent": sent_b, "anniversary_sent": sent_a}


# ---------- Festivals ----------
@api.get("/festivals")
async def list_festivals(user: str = Depends(get_user)):
    return await db.festivals.find({}, {"_id": 0}).sort("date", 1).to_list(200)


@api.post("/festivals")
async def add_festival(inp: FestivalIn, user: str = Depends(get_user)):
    f = Festival(**inp.model_dump())
    await db.festivals.insert_one(f.model_dump())
    return f


@api.put("/festivals/{fid}")
async def upd_festival(fid: str, inp: FestivalIn, user: str = Depends(get_user)):
    await db.festivals.update_one({"id": fid}, {"$set": inp.model_dump()})
    return {"ok": True}


@api.delete("/festivals/{fid}")
async def del_festival(fid: str, user: str = Depends(get_user)):
    await db.festivals.delete_one({"id": fid})
    return {"ok": True}


@api.post("/festivals/{fid}/send")
async def send_festival(fid: str, user: str = Depends(get_user)):
    f = await db.festivals.find_one({"id": fid}, {"_id": 0})
    if not f:
        raise HTTPException(404, "Festival not found")
    customers = await db.customers.find({}, {"_id": 0}).to_list(5000)
    sent = delivered = failed = 0
    for cust in customers:
        msg = personalize(f["message"], cust)
        st = await send_whatsapp(cust, msg, f"Festival:{f['name']}")
        sent += 1
        if st in ("Delivered", "Read"):
            delivered += 1
        elif st == "Failed":
            failed += 1
    await db.festivals.update_one({"id": fid}, {"$set": {"last_run": datetime.now(timezone.utc).isoformat()}})
    return {"sent": sent, "delivered": delivered, "failed": failed}


# ---------- Coupons ----------
def gen_code(prefix: str = "BV") -> str:
    return f"{prefix.upper()}{''.join(random.choices(string.ascii_uppercase + string.digits, k=6))}"


@api.get("/coupons")
async def list_coupons(user: str = Depends(get_user)):
    return await db.coupons.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/coupons")
async def add_coupon(inp: CouponIn, user: str = Depends(get_user)):
    code = gen_code(inp.prefix or "BV")
    while await db.coupons.find_one({"code": code}):
        code = gen_code(inp.prefix or "BV")
    c = Coupon(
        code=code, label=inp.label, discount=inp.discount,
        expiry=inp.expiry, usage_limit=inp.usage_limit,
    )
    await db.coupons.insert_one(c.model_dump())
    return c


@api.post("/coupons/{cid}/redeem")
async def redeem_coupon(cid: str, user: str = Depends(get_user)):
    c = await db.coupons.find_one({"id": cid}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Coupon not found")
    if not c["active"]:
        raise HTTPException(400, "Coupon inactive")
    if c["used"] >= c["usage_limit"]:
        raise HTTPException(400, "Coupon usage limit reached")
    await db.coupons.update_one({"id": cid}, {"$inc": {"used": 1}})
    return {"ok": True, "used": c["used"] + 1, "limit": c["usage_limit"]}


@api.delete("/coupons/{cid}")
async def del_coupon(cid: str, user: str = Depends(get_user)):
    await db.coupons.delete_one({"id": cid})
    return {"ok": True}


# ---------- Analytics ----------
@api.get("/analytics")
async def analytics(user: str = Depends(get_user)):
    total_customers = await db.customers.count_documents({})
    total_logs = await db.logs.count_documents({})
    delivered = await db.logs.count_documents({"status": {"$in": ["Delivered", "Read"]}})
    sent_ok = await db.logs.count_documents({"status": {"$in": ["Sent", "Delivered", "Read"]}})
    failed = await db.logs.count_documents({"status": "Failed"})
    campaigns_count = await db.campaigns.count_documents({})
    vip = await db.customers.count_documents({"customer_type": "VIP"})
    regular = await db.customers.count_documents({"customer_type": "Regular"})
    new_c = await db.customers.count_documents({"customer_type": "New"})
    coupons_active = await db.coupons.count_documents({"active": True})

    trend = []
    for i in range(6, -1, -1):
        d0 = (date.today() - timedelta(days=i)).isoformat()
        d1 = (date.today() - timedelta(days=i - 1)).isoformat()
        cnt = await db.logs.count_documents({"created_at": {"$gte": d0, "$lt": d1}})
        trend.append({"day": d0[-5:], "count": cnt})

    return {
        "total_customers": total_customers,
        "messages_sent": sent_ok,
        "delivered": delivered,
        "failed": failed,
        "campaigns": campaigns_count,
        "coupons_active": coupons_active,
        "delivery_rate": round((delivered / total_logs * 100), 1) if total_logs else 0,
        "segments": {"VIP": vip, "Regular": regular, "New": new_c},
        "trend": trend,
    }


# ---------- AI Writer ----------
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
        log.exception("AI write failed")
        raise HTTPException(500, f"AI error: {e}")


# ---------- WhatsApp Settings ----------
@api.get("/settings/whatsapp")
async def get_whatsapp(user: str = Depends(get_user)):
    cfg = await get_whatsapp_config()
    tok = cfg.get("access_token", "")
    return {
        "access_token_masked": (tok[:6] + "..." + tok[-4:]) if len(tok) > 12 else tok,
        "phone_number_id": cfg.get("phone_number_id", ""),
        "waba_id": cfg.get("waba_id", ""),
        "live_mode": cfg.get("live_mode", False),
        "default_template": cfg.get("default_template", "hello_world"),
        "configured": bool(cfg.get("access_token") and cfg.get("phone_number_id")),
    }


@api.put("/settings/whatsapp")
async def update_whatsapp(cfg: WhatsAppConfig, user: str = Depends(get_user)):
    data = cfg.model_dump()
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    # Preserve existing token if new one is masked / empty
    existing = await db.whatsapp_config.find_one({"_id": "singleton"})
    if existing and (not data["access_token"] or "..." in data["access_token"]):
        data["access_token"] = existing["access_token"]
    await db.whatsapp_config.update_one(
        {"_id": "singleton"}, {"$set": data}, upsert=True
    )
    return {"ok": True}


@api.post("/settings/whatsapp/test")
async def test_whatsapp(inp: TestSendIn, user: str = Depends(get_user)):
    result = await send_meta_whatsapp(
        inp.mobile,
        template_name=inp.template_name or "hello_world",
    )
    if result["ok"]:
        # log it
        log_entry = MessageLog(
            customer_id="test",
            customer_name="Test Send",
            mobile=inp.mobile,
            message=f"Test template: {inp.template_name}",
            kind="Test",
            status="Sent",
            provider_message_id=result.get("message_id"),
        )
        await db.logs.insert_one(log_entry.model_dump())
        return {"ok": True, "message_id": result.get("message_id")}
    return {"ok": False, "error": str(result.get("error", ""))[:1000]}


# ---------- Webhook ----------
@app.get("/api/webhooks/whatsapp")
async def verify_webhook(request: Request):
    params = request.query_params
    if params.get("hub.mode") == "subscribe" and params.get("hub.verify_token") == WEBHOOK_VERIFY_TOKEN:
        return PlainTextResponse(params.get("hub.challenge", ""))
    raise HTTPException(403, "Verification failed")


@app.post("/api/webhooks/whatsapp")
async def receive_webhook(request: Request):
    try:
        payload = await request.json()
        for entry in payload.get("entry", []):
            for change in entry.get("changes", []):
                value = change.get("value", {})
                for st in value.get("statuses", []):
                    mid = st.get("id")
                    status = st.get("status", "").capitalize()  # sent, delivered, read, failed
                    if mid and status:
                        await db.logs.update_one(
                            {"provider_message_id": mid},
                            {"$set": {"status": status}}
                        )
    except Exception as e:
        log.exception("Webhook error: %s", e)
    return {"received": True}


# ---------- Seed ----------
FESTIVAL_SEEDS = [
    ("New Year", "2026-01-01", "🎊 Happy New Year {Name}! May 2026 bring you joy, sweetness and countless moments to celebrate at Bournvill. Use code NY26 for 20% OFF today.", "sparkles"),
    ("Makar Sankranti", "2026-01-14", "🪁 Happy Makar Sankranti {Name}! Sweeten your festival with our Til-Gud cake. Show this at Bournvill to enjoy 15% OFF.", "sun"),
    ("Republic Day", "2026-01-26", "🇮🇳 Happy Republic Day {Name}! Celebrate the tricolour with our special tiranga pastry at Bournvill.", "flag"),
    ("Holi", "2026-03-04", "🎨 Happy Holi {Name}! Colour up your day with a Bournvill Thandai Cheesecake. Code HOLI25 = 25% OFF.", "sparkles"),
    ("Ram Navami", "2026-04-05", "🙏 Ram Navami greetings {Name}! Enjoy prasad-worthy peda cake at Bournvill today.", "heart"),
    ("Eid", "2026-03-31", "🌙 Eid Mubarak {Name}! Sweeten your celebrations with our special sheer-khurma cupcakes at Bournvill.", "moon"),
    ("Rath Yatra", "2026-07-05", "🚩 Jai Jagannath {Name}! Take home our special Puri-style pancakes today at Bournvill.", "flag"),
    ("Raksha Bandhan", "2026-08-08", "🎀 Happy Raksha Bandhan {Name}! Gift your sibling a Bournvill hamper — use RAKHI20 for 20% OFF.", "heart"),
    ("Janmashtami", "2026-08-15", "🦚 Happy Janmashtami {Name}! Try our special white-chocolate makhan mithai at Bournvill today.", "sparkles"),
    ("Ganesh Chaturthi", "2026-08-25", "🕉️ Ganpati Bappa Morya {Name}! Modak brownies are back at Bournvill! Use GANESH15 for 15% OFF.", "sparkles"),
    ("Durga Puja", "2026-10-13", "🌺 Shubho Bijoya {Name}! Try our Kolkata-style rosogolla cheesecake at Bournvill.", "heart"),
    ("Dussehra", "2026-10-15", "🏹 Happy Dussehra {Name}! Victory tastes sweeter with a Bournvill chocolate ravan bar. Code DUSSEHRA20.", "sparkles"),
    ("Diwali", "2026-11-02", "✨ Happy Diwali {Name}! May your life be filled with sweetness and happiness. Celebrate with Bournvill Cafe & Bakery. Use code DIWALI20 for 20% OFF.", "sparkles"),
    ("Christmas", "2026-12-25", "🎄 Merry Christmas {Name}! Bournvill wishes you warmth and joy. Grab our plum cake with code XMAS25 for 25% OFF.", "gift"),
]


async def seed():
    if await db.admins.count_documents({}) == 0:
        pw = bcrypt.hashpw(ADMIN_PASSWORD.encode(), bcrypt.gensalt()).decode()
        await db.admins.insert_one({"email": ADMIN_EMAIL, "password_hash": pw})
        log.info("Seeded admin: %s", ADMIN_EMAIL)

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

    if await db.festivals.count_documents({}) == 0:
        for n, d, m, ic in FESTIVAL_SEEDS:
            await db.festivals.insert_one(Festival(name=n, date=d, message=m, icon=ic).model_dump())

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

    # WhatsApp config seed from env
    if not await db.whatsapp_config.find_one({"_id": "singleton"}) and META_ACCESS_TOKEN:
        await db.whatsapp_config.insert_one({
            "_id": "singleton",
            "access_token": META_ACCESS_TOKEN,
            "phone_number_id": META_PHONE_NUMBER_ID,
            "waba_id": META_WABA_ID,
            "live_mode": WHATSAPP_LIVE_MODE,
            "default_template": "hello_world",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        })
        log.info("Seeded WhatsApp config (live_mode=%s)", WHATSAPP_LIVE_MODE)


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
