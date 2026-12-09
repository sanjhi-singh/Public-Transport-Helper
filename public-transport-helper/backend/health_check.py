"""8-point automated backend diagnostic script for Public Transport Helper."""

import sys
import uuid
from fastapi.testclient import TestClient

from main import app


def run_health_check() -> int:
    results: list[tuple[str, bool, str]] = []
    unique_email = f"healthcheck_{uuid.uuid4().hex[:8]}@campus.edu"
    test_password = f"Transit_{uuid.uuid4().hex[:10]}"

    with TestClient(app) as client:
        # 1. Database connection & bootstrap hydration
        boot = client.get("/api/bootstrap")
        ok_db = boot.status_code == 200 and len(boot.json().get("stops", [])) >= 8
        results.append(
            (
                "1. Database connection & seeded data",
                ok_db,
                f"HTTP {boot.status_code}, stops={len(boot.json().get('stops', []))}" if boot.status_code == 200 else f"HTTP {boot.status_code}",
            )
        )

        # 2. User registration (signup) with contact details
        signup_res = client.post(
            "/api/auth/signup",
            json={
                "name": "Health Check Commuter",
                "email": unique_email,
                "password": test_password,
                "phone_number": "+91-9876543210",
                "emergency_contact_name": "Campus Guardian",
                "emergency_contact_phone": "+91-9811122233",
            },
        )
        ok_signup = signup_res.status_code == 201 and "access_token" in signup_res.json()
        results.append(
            (
                "2. User registration & initial contact (/api/auth/signup)",
                ok_signup,
                f"HTTP {signup_res.status_code}",
            )
        )

        # 3. User login & /api/auth/me
        login_res = client.post(
            "/api/auth/login",
            json={"email": unique_email, "password": test_password},
        )
        token = login_res.json().get("access_token", "") if login_res.status_code == 200 else ""
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        me_res = client.get("/api/auth/me", headers=headers)
        ok_login = login_res.status_code == 200 and me_res.status_code == 200
        results.append(
            (
                "3. User login & JWT session (/api/auth/login, /api/auth/me)",
                ok_login,
                f"login={login_res.status_code}, me={me_res.status_code}",
            )
        )

        # 4. User profile preferences & contact detail saving
        pref_res = client.patch(
            "/api/auth/preferences",
            headers=headers,
            json={"preferred_language": "hi", "high_contrast_mode": True},
        )
        contact_res = client.put(
            "/api/user/contact",
            headers=headers,
            json={
                "phone_number": "+91-9876500001",
                "emergency_contact_name": "Home Contact",
                "emergency_contact_phone": "+91-9811100002",
            },
        )
        ok_pref = (
            pref_res.status_code == 200
            and pref_res.json().get("preferred_language") == "hi"
            and pref_res.json().get("high_contrast_mode") is True
            and contact_res.status_code == 200
            and contact_res.json().get("phone_number") == "+91-9876500001"
        )
        results.append(
            (
                "4. User profile preferences & contact saving",
                ok_pref,
                f"prefs={pref_res.status_code}, contact={contact_res.status_code}",
            )
        )

        # 5. User activity & weekend travel history saving (Saturday 2026-12-12)
        stops = boot.json().get("stops", []) if boot.status_code == 200 else []
        plan_ok = False
        weekend_log_ok = False
        if len(stops) >= 5:
            origin_id = stops[0]["id"]
            dest_id = stops[4]["id"]
            plan_res = client.get(
                f"/api/journey/plan?origin_id={origin_id}&destination_id={dest_id}&travel_date=2026-12-12",
                headers=headers,
            )
            plan_ok = plan_res.status_code == 200 and plan_res.json().get("total_options", 0) >= 1
            log_res = client.post(
                "/api/history",
                headers=headers,
                json={
                    "origin_stop_id": origin_id,
                    "destination_stop_id": dest_id,
                    "route_id": 1,
                    "mode_filter": "bus",
                    "travel_date": "2026-12-13",
                    "notes": "Sunday weekend trip to ISBT",
                },
            )
            weekend_log_ok = (
                log_res.status_code == 201
                and log_res.json().get("is_weekend") is True
                and log_res.json().get("day_of_week") == "Sunday"
            )
        results.append(
            (
                "5. Journey planning & weekend travel history saving",
                plan_ok and weekend_log_ok,
                "Saved weekend Saturday/Sunday trips into user_history"
                if (plan_ok and weekend_log_ok)
                else "Failed to log weekend travel history",
            )
        )

        # 6. Fetching saved weekend history & favourites
        hist_res = client.get("/api/history?weekend_only=true", headers=headers)
        wknd_res = client.get("/api/history/weekend", headers=headers)
        fav_add = client.post("/api/favourites/1", headers=headers)
        fav_list = client.get("/api/favourites", headers=headers)
        ok_hist = (
            hist_res.status_code == 200
            and len(hist_res.json()) >= 2
            and wknd_res.status_code == 200
            and wknd_res.json().get("total_weekend_trips", 0) >= 2
            and fav_add.status_code == 201
            and fav_list.status_code == 200
            and len(fav_list.json()) >= 1
        )
        results.append(
            (
                "6. Fetching weekend travel history & favourites",
                ok_hist,
                f"weekend_trips={wknd_res.json().get('total_weekend_trips', 0) if wknd_res.status_code == 200 else 0}, favourites={len(fav_list.json()) if fav_list.status_code == 200 else 0}",
            )
        )

        # 7. Notifications storage & read acknowledgement
        notif_res = client.get("/api/notifications", headers=headers)
        notif_list = notif_res.json() if notif_res.status_code == 200 else []
        user_notif = next((n for n in notif_list if n.get("user_id") is not None), None)
        mark_ok = False
        if user_notif:
            mark_res = client.patch(
                f"/api/notifications/{user_notif['id']}/read",
                headers=headers,
            )
            mark_ok = mark_res.status_code == 200 and mark_res.json().get("is_read") is True
        results.append(
            (
                "7. Notifications storage & read state",
                notif_res.status_code == 200 and len(notif_list) >= 1 and mark_ok,
                f"notifications={len(notif_list)}, mark_read={mark_ok}",
            )
        )

        # 8. Server full health endpoint & core endpoints
        full_health = client.get("/api/health/full")
        missed_res = client.get("/api/journey/missed?route_id=1&missed_time=08:10%20AM")
        ok_server = (
            full_health.status_code == 200
            and full_health.json().get("overall_status") == "healthy"
            and missed_res.status_code == 200
        )
        results.append(
            (
                "8. API endpoints & /api/health/full",
                ok_server,
                f"health={full_health.status_code}, missed={missed_res.status_code}",
            )
        )

    print("\n=== Public Transport Helper — 8-Point Backend Health Check ===")
    failures = 0
    for label, passed, detail in results:
        tag = "PASS" if passed else "FAIL"
        if not passed:
            failures += 1
        print(f"[{tag}] {label} -> {detail}")
    print(f"Summary: {len(results) - failures}/{len(results)} checks passed.\n")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(run_health_check())
