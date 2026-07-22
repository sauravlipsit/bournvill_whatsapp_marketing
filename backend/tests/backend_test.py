"""
Phase 2 backend tests for Bournvill Cafe WhatsApp Marketing.
Covers: WhatsApp settings, festivals CRUD & send, coupons CRUD & redeem,
campaign preview, logs, existing endpoints sanity.
"""
import os
import pytest
import requests

BASE = os.environ.get("REACT_APP_BACKEND_URL", "https://bakery-marketing-pro.preview.emergentagent.com").rstrip("/")
API = f"{BASE}/api"

ADMIN_EMAIL = "bournvillcafe@gmail.com"
ADMIN_PW = "Bournvill@123"
TEST_MOBILE = "+917205375038"


@pytest.fixture(scope="session")
def token():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PW}, timeout=15)
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="session")
def h(token):
    return {"Authorization": f"Bearer {token}"}


# ---------- Auth ----------
def test_auth_me(h):
    r = requests.get(f"{API}/auth/me", headers=h, timeout=10)
    assert r.status_code == 200
    assert r.json()["email"] == ADMIN_EMAIL


# ---------- WhatsApp Settings ----------
class TestWhatsAppSettings:
    def test_get_settings_configured_live(self, h):
        r = requests.get(f"{API}/settings/whatsapp", headers=h, timeout=10)
        assert r.status_code == 200
        d = r.json()
        assert d["configured"] is True
        assert d["live_mode"] is True
        assert d["phone_number_id"] == "1232864316580783"
        assert d["waba_id"] == "1347186674231020"
        assert "..." in d["access_token_masked"]

    def test_put_preserves_token_when_masked(self, h):
        # Get current masked
        cur = requests.get(f"{API}/settings/whatsapp", headers=h, timeout=10).json()
        payload = {
            "access_token": cur["access_token_masked"],  # masked value with '...'
            "phone_number_id": cur["phone_number_id"],
            "waba_id": cur["waba_id"],
            "live_mode": True,
            "default_template": "hello_world",
        }
        r = requests.put(f"{API}/settings/whatsapp", headers=h, json=payload, timeout=10)
        assert r.status_code == 200
        # Verify still configured
        d = requests.get(f"{API}/settings/whatsapp", headers=h, timeout=10).json()
        assert d["configured"] is True
        assert d["live_mode"] is True

    def test_put_toggle_live_mode(self, h):
        cur = requests.get(f"{API}/settings/whatsapp", headers=h, timeout=10).json()
        payload = {
            "access_token": cur["access_token_masked"],
            "phone_number_id": cur["phone_number_id"],
            "waba_id": cur["waba_id"],
            "live_mode": False,
            "default_template": "hello_world",
        }
        assert requests.put(f"{API}/settings/whatsapp", headers=h, json=payload, timeout=10).status_code == 200
        d = requests.get(f"{API}/settings/whatsapp", headers=h, timeout=10).json()
        assert d["live_mode"] is False
        # Restore
        payload["live_mode"] = True
        assert requests.put(f"{API}/settings/whatsapp", headers=h, json=payload, timeout=10).status_code == 200
        d = requests.get(f"{API}/settings/whatsapp", headers=h, timeout=10).json()
        assert d["live_mode"] is True

    def test_send_test_message(self, h):
        r = requests.post(f"{API}/settings/whatsapp/test", headers=h,
                          json={"mobile": TEST_MOBILE, "template_name": "hello_world"}, timeout=30)
        assert r.status_code == 200
        d = r.json()
        # Real Meta call: ok:true expected, but token may have expired.
        if not d.get("ok"):
            pytest.skip(f"Meta API token likely expired (24h test-tier). Error: {d.get('error','')[:200]}")
        assert d["ok"] is True
        assert d.get("message_id", "").startswith("wamid")


# ---------- Festivals ----------
class TestFestivals:
    def test_list_14_seeded(self, h):
        r = requests.get(f"{API}/festivals", headers=h, timeout=10)
        assert r.status_code == 200
        festivals = r.json()
        assert len(festivals) >= 14
        names = {f["name"] for f in festivals}
        for expected in ["New Year", "Makar Sankranti", "Republic Day", "Holi", "Eid",
                         "Ram Navami", "Rath Yatra", "Raksha Bandhan", "Janmashtami",
                         "Ganesh Chaturthi", "Durga Puja", "Dussehra", "Diwali", "Christmas"]:
            assert expected in names, f"Missing {expected}"

    def test_create_toggle_delete(self, h):
        payload = {"name": "TEST_Festival", "date": "2026-06-01",
                   "message": "Hi {Name}!", "enabled": True, "icon": "sparkles"}
        r = requests.post(f"{API}/festivals", headers=h, json=payload, timeout=10)
        assert r.status_code == 200
        fid = r.json()["id"]

        # Toggle enabled off
        payload["enabled"] = False
        r = requests.put(f"{API}/festivals/{fid}", headers=h, json=payload, timeout=10)
        assert r.status_code == 200
        # Verify
        got = [f for f in requests.get(f"{API}/festivals", headers=h).json() if f["id"] == fid][0]
        assert got["enabled"] is False

        # Delete
        r = requests.delete(f"{API}/festivals/{fid}", headers=h, timeout=10)
        assert r.status_code == 200
        remaining_ids = [f["id"] for f in requests.get(f"{API}/festivals", headers=h).json()]
        assert fid not in remaining_ids


# ---------- Coupons ----------
class TestCoupons:
    def test_generate_unique_codes(self, h):
        codes = set()
        created = []
        for i in range(3):
            r = requests.post(f"{API}/coupons", headers=h, json={
                "label": f"TEST_Coupon_{i}", "discount": "10%",
                "expiry": "2026-12-31", "prefix": "BV", "usage_limit": 2,
            }, timeout=10)
            assert r.status_code == 200
            d = r.json()
            assert d["code"].startswith("BV")
            assert d["code"] not in codes
            codes.add(d["code"])
            created.append(d["id"])
        # cleanup
        for cid in created:
            requests.delete(f"{API}/coupons/{cid}", headers=h)

    def test_redeem_and_limit(self, h):
        r = requests.post(f"{API}/coupons", headers=h, json={
            "label": "TEST_RedeemCoupon", "discount": "10%",
            "expiry": "2026-12-31", "prefix": "BV", "usage_limit": 2,
        }, timeout=10)
        cid = r.json()["id"]
        # 1st redeem
        r1 = requests.post(f"{API}/coupons/{cid}/redeem", headers=h, timeout=10)
        assert r1.status_code == 200 and r1.json()["used"] == 1
        # 2nd redeem
        r2 = requests.post(f"{API}/coupons/{cid}/redeem", headers=h, timeout=10)
        assert r2.status_code == 200 and r2.json()["used"] == 2
        # 3rd should fail
        r3 = requests.post(f"{API}/coupons/{cid}/redeem", headers=h, timeout=10)
        assert r3.status_code == 400
        requests.delete(f"{API}/coupons/{cid}", headers=h)


# ---------- Campaign preview & send ----------
class TestCampaignPreview:
    def test_preview_and_send(self, h):
        # Create campaign
        r = requests.post(f"{API}/campaigns", headers=h, json={
            "name": "TEST_VIP_Campaign",
            "message": "Hi {Name}! Special VIP offer for you.",
            "audience": "VIP",
        }, timeout=10)
        assert r.status_code == 200
        cid = r.json()["id"]

        # Preview
        p = requests.get(f"{API}/campaigns/{cid}/preview", headers=h, timeout=10)
        assert p.status_code == 200
        pd = p.json()
        assert pd["audience"] == "VIP"
        assert pd["recipient_count"] >= 1
        assert "{Name}" not in pd["sample_preview"]
        assert pd["sample_recipient"]

        # Send (mock or live depending on config). Because live_mode=true, real Meta calls happen
        # We temporarily switch to mock mode to avoid burning meta quota
        cur = requests.get(f"{API}/settings/whatsapp", headers=h).json()
        requests.put(f"{API}/settings/whatsapp", headers=h, json={
            "access_token": cur["access_token_masked"],
            "phone_number_id": cur["phone_number_id"],
            "waba_id": cur["waba_id"],
            "live_mode": False, "default_template": "hello_world",
        })
        try:
            s = requests.post(f"{API}/campaigns/{cid}/send", headers=h, timeout=60)
            assert s.status_code == 200
            sd = s.json()
            assert sd["sent"] == pd["recipient_count"]
        finally:
            requests.put(f"{API}/settings/whatsapp", headers=h, json={
                "access_token": cur["access_token_masked"],
                "phone_number_id": cur["phone_number_id"],
                "waba_id": cur["waba_id"],
                "live_mode": True, "default_template": "hello_world",
            })
            requests.delete(f"{API}/campaigns/{cid}", headers=h)


# ---------- Logs ----------
def test_logs_have_provider_ids_if_live_sent(h):
    r = requests.get(f"{API}/logs?limit=50", headers=h, timeout=10)
    assert r.status_code == 200
    logs = r.json()
    # At least verify list works
    assert isinstance(logs, list)
    # If any 'Test' kind logs exist, they should have provider_message_id
    test_logs = [l for l in logs if l.get("kind") == "Test" and l.get("status") == "Sent"]
    for tl in test_logs[:3]:
        assert tl.get("provider_message_id"), "Test send log missing provider_message_id"


# ---------- Analytics sanity ----------
def test_analytics(h):
    r = requests.get(f"{API}/analytics", headers=h, timeout=10)
    assert r.status_code == 200
    d = r.json()
    for k in ["total_customers", "messages_sent", "delivered", "failed",
              "campaigns", "coupons_active", "segments", "trend"]:
        assert k in d
