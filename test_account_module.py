#!/usr/bin/env python3
"""12-Point Automated Verification Script for Public Transport Helper My Account Module."""

from __future__ import annotations

import ast
import base64
import json
import os
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any

BASE_URL = os.getenv("TEST_BASE_URL", "http://127.0.0.1:3000").rstrip("/")

# Valid 1x1 transparent PNG image (67 bytes)
VALID_1X1_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
)


def http_request(
    method: str,
    path: str,
    *,
    token: str | None = None,
    json_body: dict[str, Any] | None = None,
    raw_body: bytes | None = None,
    headers: dict[str, str] | None = None,
) -> tuple[int, dict[str, str], bytes]:
    url = f"{BASE_URL}{path}"
    req_headers: dict[str, str] = dict(headers or {})
    data: bytes | None = raw_body
    if json_body is not None:
        data = json.dumps(json_body).encode("utf-8")
        req_headers.setdefault("Content-Type", "application/json")
    if token:
        req_headers["Authorization"] = f"Bearer {token}"

    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            resp_headers = {k.lower(): v for k, v in resp.headers.items()}
            return resp.status, resp_headers, resp.read()
    except urllib.error.HTTPError as err:
        resp_headers = {k.lower(): v for k, v in err.headers.items()} if err.headers else {}
        return err.code, resp_headers, err.read()


def http_json(
    method: str,
    path: str,
    *,
    token: str | None = None,
    json_body: dict[str, Any] | None = None,
) -> tuple[int, Any]:
    status, _headers, body = http_request(method, path, token=token, json_body=json_body)
    if not body:
        return status, None
    try:
        return status, json.loads(body.decode("utf-8"))
    except json.JSONDecodeError:
        return status, body.decode("utf-8", errors="replace")


def build_multipart_png(field_name: str, filename: str, png_bytes: bytes) -> tuple[bytes, str]:
    boundary = f"----PTHBoundary{uuid.uuid4().hex}"
    parts = [
        f"--{boundary}\r\n".encode("utf-8"),
        (
            f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'
            f"Content-Type: image/png\r\n\r\n"
        ).encode("utf-8"),
        png_bytes,
        f"\r\n--{boundary}--\r\n".encode("utf-8"),
    ]
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


def main() -> int:
    run_id = uuid.uuid4().hex[:8]
    user_a_email = f"aarav.{run_id}@example.com"
    user_a_pass = "CampusPass#2026"
    user_b_email = f"meera.{run_id}@example.com"
    user_b_pass = "OtherUser#2026"

    results: list[tuple[int, str, bool, str]] = []
    uploaded_avatar_path: str | None = None

    state: dict[str, Any] = {
        "token_a": None,
        "token_b": None,
        "user_a_id": None,
        "manual_trip_id": None,
        "booking_id": None,
        "booking_trip_id": None,
        "extra_manual_trip_id": None,
    }

    def record(test_no: int, name: str, fn) -> None:
        try:
            detail = fn()
            results.append((test_no, name, True, detail))
        except Exception as exc:  # noqa: BLE001
            results.append((test_no, name, False, f"{type(exc).__name__}: {exc}"))

    # 1. User A Sign Up & Log In
    def test_01() -> str:
        status, signup_data = http_json(
            "POST",
            "/api/auth/signup",
            json_body={
                "full_name": "Aarav Sharma",
                "email": user_a_email,
                "password": user_a_pass,
                "phone_number": "+91 9876543210",
                "country": "India",
                "city": "New Delhi",
            },
        )
        assert status == 201, f"Expected 201 signup, got {status}: {signup_data}"
        assert signup_data.get("access_token"), "Missing signup access_token"

        status_login, login_data = http_json(
            "POST",
            "/api/auth/login",
            json_body={"email": user_a_email, "password": user_a_pass},
        )
        assert status_login == 200, f"Expected 200 login, got {status_login}: {login_data}"
        assert login_data.get("access_token"), "Missing login access_token"
        state["token_a"] = login_data["access_token"]
        state["user_a_id"] = login_data["user"]["user_id"]

        st_home, _, body_home = http_request("GET", "/")
        assert st_home == 200 and b"<title>" in body_home, f"Root SPA failed: {st_home}"
        return f"Signed up & logged in user_id={state['user_a_id']}"

    # 2. User A fetches Profile & Contact Details
    def test_02() -> str:
        st, data = http_json("GET", "/api/user/profile", token=state["token_a"])
        assert st == 200, f"Expected 200 profile GET, got {st}: {data}"
        assert data["email"] == user_a_email
        assert data["full_name"] == "Aarav Sharma"
        return f"Fetched profile for {data['email']}"

    # 3. User A edits Contact Details and verifies persistence
    def test_03() -> str:
        payload = {
            "full_name": "Aarav K. Sharma",
            "phone_number": "+91 9811122233",
            "country": "India",
            "state": "Delhi",
            "city": "South Delhi",
            "address": "Hostel Block B, Campus Road",
            "postal_code": "110016",
            "date_of_birth": "2002-05-14",
        }
        st, updated = http_json(
            "PUT", "/api/user/profile", token=state["token_a"], json_body=payload
        )
        assert st == 200, f"Expected 200 profile PUT, got {st}: {updated}"

        st2, fetched = http_json("GET", "/api/user/profile", token=state["token_a"])
        assert st2 == 200
        for key, val in payload.items():
            assert fetched.get(key) == val, f"Mismatch for {key}: {fetched.get(key)} != {val}"
        return "Contact details persisted accurately"

    # 4. User A uploads Profile Photo (multipart) and verifies image URL is served
    def test_04() -> str:
        nonlocal uploaded_avatar_path
        multipart_body, content_type = build_multipart_png(
            "file", "avatar.png", VALID_1X1_PNG
        )
        st, _hdrs, raw = http_request(
            "POST",
            "/api/user/profile/photo",
            token=state["token_a"],
            raw_body=multipart_body,
            headers={"Content-Type": content_type},
        )
        assert st == 200, f"Expected 200 avatar upload, got {st}: {raw!r}"
        data = json.loads(raw.decode("utf-8"))
        photo_url = data.get("profile_photo_url", "")
        assert photo_url.startswith("/uploads/avatars/"), f"Unexpected photo_url: {photo_url}"

        uploaded_avatar_path = photo_url
        st_img, img_hdrs, img_bytes = http_request("GET", photo_url)
        assert st_img == 200, f"Uploaded avatar fetch failed with {st_img}"
        assert img_bytes.startswith(b"\x89PNG"), "Uploaded avatar is not valid PNG bytes"
        assert "image/png" in img_hdrs.get("content-type", "")
        return f"Uploaded & verified {photo_url}"

    # 5. User A adds Manual Travel History record (trip_source='Manual', booking_id=None)
    def test_05() -> str:
        st, created = http_json(
            "POST",
            "/api/travel-history",
            token=state["token_a"],
            json_body={
                "destination": "Central Metro Junction",
                "starting_location": "University Main Gate",
                "departure_date": "2026-08-15",
                "return_date": "2026-08-15",
                "number_of_travellers": 2,
                "travel_category": "City Bus",
                "booking_status": "Upcoming",
                "trip_description": "Weekend study group transit trip",
            },
        )
        assert st == 201, f"Expected 201 manual trip create, got {st}: {created}"
        assert created["trip_source"] == "Manual"
        assert created["booking_id"] is None
        assert created["is_weekend"] is True
        state["manual_trip_id"] = created["trip_id"]
        return f"Created manual trip_id={state['manual_trip_id']} (booking_id=None)"

    # 6. User A edits Manual Travel History record
    def test_06() -> str:
        tid = state["manual_trip_id"]
        st, updated = http_json(
            "PUT",
            f"/api/travel-history/{tid}",
            token=state["token_a"],
            json_body={
                "destination": "Connaught Place Terminal",
                "number_of_travellers": 3,
                "booking_status": "Completed",
                "trip_description": "Updated weekend group trip",
            },
        )
        assert st == 200, f"Expected 200 manual trip edit, got {st}: {updated}"
        assert updated["destination"] == "Connaught Place Terminal"
        assert updated["number_of_travellers"] == 3
        assert updated["booking_status"] == "Completed"
        return f"Edited manual trip_id={tid}"

    # 7. User A deletes Manual Travel History record
    def test_07() -> str:
        tid = state["manual_trip_id"]
        st, deleted = http_json(
            "DELETE", f"/api/travel-history/{tid}", token=state["token_a"]
        )
        assert st == 200 and deleted.get("deleted") is True, f"Delete failed: {st} {deleted}"

        st_list, rows = http_json("GET", "/api/travel-history", token=state["token_a"])
        assert st_list == 200
        assert all(r["trip_id"] != tid for r in rows), "Deleted trip still returned!"
        return f"Deleted manual trip_id={tid} and verified removal"

    # 8. User A creates Confirmed Booking -> single linked Travel_History row
    def test_08() -> str:
        st, res = http_json(
            "POST",
            "/api/bookings",
            token=state["token_a"],
            json_body={
                "starting_location": "University Main Gate",
                "destination": "Airport Express T3",
                "travel_date": "2026-09-12",
                "return_date": "2026-09-14",
                "number_of_travellers": 1,
                "travel_category": "Local/Outstation Train",
                "fare_amount": 120,
                "payment_status": "Paid",
            },
        )
        assert st == 201, f"Expected 201 booking create, got {st}: {res}"
        bk = res["booking"]
        hist = res["travel_history_entry"]
        assert bk["booking_id"].startswith("PTH-BK-")
        assert bk["booking_status"] == "Confirmed"
        assert hist["trip_source"] == "Booking"
        assert hist["booking_id"] == bk["booking_id"]
        assert hist["booking_status"] == "Upcoming"

        st_list, trips = http_json("GET", "/api/travel-history", token=state["token_a"])
        assert st_list == 200
        linked = [t for t in trips if t.get("booking_id") == bk["booking_id"]]
        assert len(linked) == 1, f"Expected 1 linked trip row, found {len(linked)}"

        state["booking_id"] = bk["booking_id"]
        state["booking_trip_id"] = hist["trip_id"]
        return f"Created booking_id={bk['booking_id']} synced to trip_id={hist['trip_id']}"

    # 9. Cancel Booking updates BOTH Bookings & Travel_History to 'Cancelled' + blocks manual edit/delete
    def test_09() -> str:
        bid = state["booking_id"]
        btid = state["booking_trip_id"]

        st, res = http_json(
            "PATCH", f"/api/bookings/{bid}/cancel", token=state["token_a"]
        )
        assert st == 200, f"Expected 200 cancel, got {st}: {res}"
        assert res["booking"]["booking_status"] == "Cancelled"
        assert res["travel_history_entry"]["booking_status"] == "Cancelled"

        st_b, bookings = http_json("GET", "/api/bookings", token=state["token_a"])
        assert st_b == 200
        matched_b = [b for b in bookings if b["booking_id"] == bid]
        assert len(matched_b) == 1 and matched_b[0]["booking_status"] == "Cancelled"

        st_t, trips = http_json("GET", "/api/travel-history", token=state["token_a"])
        assert st_t == 200
        matched_t = [t for t in trips if t["booking_id"] == bid]
        assert len(matched_t) == 1 and matched_t[0]["booking_status"] == "Cancelled"

        st_edit, _ = http_json(
            "PUT",
            f"/api/travel-history/{btid}",
            token=state["token_a"],
            json_body={"destination": "Tampered"},
        )
        assert st_edit == 403, f"Expected 403 editing booking trip, got {st_edit}"

        st_del, _ = http_json(
            "DELETE", f"/api/travel-history/{btid}", token=state["token_a"]
        )
        assert st_del == 403, f"Expected 403 deleting booking trip, got {st_del}"
        return f"Cancelled {bid} cleanly without deletion; direct trip edit/delete blocked (403)"

    # 10. Fresh Log In retrieves persisted Contact Details, Bookings, and Travel History
    def test_10() -> str:
        st_login, login_data = http_json(
            "POST",
            "/api/auth/login",
            json_body={"email": user_a_email, "password": user_a_pass},
        )
        assert st_login == 200
        fresh_token = login_data["access_token"]

        st_p, prof = http_json("GET", "/api/user/profile", token=fresh_token)
        st_b, bookings = http_json("GET", "/api/bookings", token=fresh_token)
        st_t, trips = http_json("GET", "/api/travel-history", token=fresh_token)
        assert st_p == 200 and prof["city"] == "South Delhi"
        assert st_b == 200 and any(b["booking_id"] == state["booking_id"] for b in bookings)
        assert st_t == 200 and any(t["booking_id"] == state["booking_id"] for t in trips)
        state["token_a"] = fresh_token
        return "Fresh login restored profile, bookings, and travel history"

    # 11. Cross-User Isolation (User B blocked from reading/modifying/deleting User A data)
    def test_11() -> str:
        # Create another manual trip for User A to test ownership protection on PUT/DELETE
        st_m, m_trip = http_json(
            "POST",
            "/api/travel-history",
            token=state["token_a"],
            json_body={
                "destination": "Academic Block C",
                "starting_location": "Hostel Gate",
                "departure_date": "2026-09-20",
                "number_of_travellers": 1,
                "travel_category": "Campus Commute",
            },
        )
        assert st_m == 201
        state["extra_manual_trip_id"] = m_trip["trip_id"]

        st_b_reg, reg_b = http_json(
            "POST",
            "/api/auth/signup",
            json_body={
                "full_name": "Meera Nair",
                "email": user_b_email,
                "password": user_b_pass,
            },
        )
        assert st_b_reg == 201
        token_b = reg_b["access_token"]
        state["token_b"] = token_b

        st_bt, b_trips = http_json("GET", "/api/travel-history", token=token_b)
        st_bb, b_bookings = http_json("GET", "/api/bookings", token=token_b)
        assert st_bt == 200 and len(b_trips) == 0, "User B saw another user's trips!"
        assert st_bb == 200 and len(b_bookings) == 0, "User B saw another user's bookings!"

        st_put, _ = http_json(
            "PUT",
            f"/api/travel-history/{state['extra_manual_trip_id']}",
            token=token_b,
            json_body={"destination": "Hijacked"},
        )
        assert st_put in (403, 404), f"Expected 403/404 cross-user edit, got {st_put}"

        st_del, _ = http_json(
            "DELETE",
            f"/api/travel-history/{state['extra_manual_trip_id']}",
            token=token_b,
        )
        assert st_del in (403, 404), f"Expected 403/404 cross-user delete, got {st_del}"

        st_cancel, _ = http_json(
            "PATCH",
            f"/api/bookings/{state['booking_id']}/cancel",
            token=token_b,
        )
        assert st_cancel in (403, 404), f"Expected 403/404 cross-user cancel, got {st_cancel}"

        # Unauthenticated access check
        st_unauth, _ = http_json("GET", "/api/user/profile")
        assert st_unauth == 401, f"Expected 401 unauthenticated profile, got {st_unauth}"
        return "Cross-user isolation & unauthenticated rejection verified (403/401)"

    # 12. Existing Public Transport Helper Features, Routes, Saved Routes & Syntax Checks
    def test_12() -> str:
        st_h, health = http_json("GET", "/api/health")
        assert st_h == 200 and health.get("status") == "ok", f"Health check failed: {st_h}"

        st_fp, fp = http_json(
            "POST",
            "/api/auth/forgot-password",
            json_body={"email": user_a_email},
        )
        assert st_fp == 200 and fp.get("reset_requested") is True

        st_sr_put, sr_put = http_json(
            "PUT",
            "/api/user/saved-routes",
            token=state["token_a"],
            json_body={"route_ids": ["route_101", "route_202"]},
        )
        assert st_sr_put == 200 and sr_put.get("route_ids") == ["route_101", "route_202"]

        st_sr_get, sr_get = http_json("GET", "/api/user/saved-routes", token=state["token_a"])
        assert st_sr_get == 200 and sr_get.get("route_ids") == ["route_101", "route_202"]

        st_backend, _, _ = http_request("GET", "/backend")
        assert st_backend == 200, f"/backend returned {st_backend}"

        # Verify core existing frontend components still exist
        required_files = [
            "src/components/PlanJourneyView.tsx",
            "src/components/RouteDirectoryView.tsx",
            "src/components/RouteDetailsView.tsx",
            "src/components/SavedRoutesView.tsx",
            "src/components/EmergencySafetyView.tsx",
            "src/components/FareGuideModal.tsx",
            "src/components/LostAndFoundModal.tsx",
            "src/components/RateStopModal.tsx",
            "src/components/BackendPage.tsx",
            "src/components/MyAccountView.tsx",
        ]
        for rel in required_files:
            assert Path(rel).is_file(), f"Missing component: {rel}"

        # Parse FastAPI backend files to verify Python AST syntax
        for py_file in Path("public-transport-helper/backend").glob("*.py"):
            ast.parse(py_file.read_text(encoding="utf-8"), filename=str(py_file))

        return "Health, saved routes, forgot-password, existing views, and Python AST verified"

    tests = [
        (1, "User A Sign Up & Log In", test_01),
        (2, "Fetch Profile & Contact Details", test_02),
        (3, "Update & Persist Contact Details", test_03),
        (4, "Upload & Serve Profile Avatar", test_04),
        (5, "Create Manual Travel History", test_05),
        (6, "Edit Manual Travel History", test_06),
        (7, "Delete Manual Travel History", test_07),
        (8, "Create Booking + Synced History", test_08),
        (9, "Cancel Booking + Protect Synced Row", test_09),
        (10, "Fresh Login Persistence Check", test_10),
        (11, "Cross-User Isolation Enforcement", test_11),
        (12, "Existing App & Backend Regression", test_12),
    ]

    try:
        for num, title, fn in tests:
            record(num, title, fn)
    finally:
        # Remove temporary uploaded test avatar artifact if created
        if uploaded_avatar_path and uploaded_avatar_path.startswith("/uploads/avatars/"):
            rel_avatar = Path(uploaded_avatar_path.lstrip("/"))
            if rel_avatar.is_file():
                try:
                    rel_avatar.unlink()
                except OSError:
                    pass

    print("\n=== 12-Point My Account Module Verification Report ===")
    passed = 0
    for num, title, ok, detail in results:
        status_label = "PASS" if ok else "FAIL"
        if ok:
            passed += 1
        print(f"[{status_label}] Test {num:02d} - {title}: {detail}")

    print(f"\nSummary: {passed}/{len(results)} passed")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
