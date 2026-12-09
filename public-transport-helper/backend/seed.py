from sqlalchemy.orm import Session

from models import (
    Departure,
    EmergencyContact,
    Feedback,
    LostAndFound,
    Notification,
    Route,
    RouteStop,
    Stop,
)


def seed_database(db: Session) -> None:
    """Populate Indian university campus and city bus/train data on first startup."""
    if db.query(Stop).count() > 0:
        return

    # 1. 8 Realistic Indian University & City Bus/Train Stops
    stops_seed = [
        Stop(
            name="Main Campus Gate 1",
            landmark="University Main Entrance & Security Desk",
            latitude=28.5450,
            longitude=77.1926,
            lighting_score=4.8,
            cleanliness_score=4.6,
            safety_score=4.9,
            rating_count=24,
            accessible=True,
        ),
        Stop(
            name="Central Library",
            landmark="Academic Quad & 24x7 Reading Hall",
            latitude=28.5472,
            longitude=77.1904,
            lighting_score=4.7,
            cleanliness_score=4.8,
            safety_score=4.8,
            rating_count=16,
            accessible=True,
        ),
        Stop(
            name="Hostel Block A",
            landmark="Student Residences & Central Dining Hall",
            latitude=28.5495,
            longitude=77.1879,
            lighting_score=4.4,
            cleanliness_score=4.2,
            safety_score=4.5,
            rating_count=14,
            accessible=True,
        ),
        Stop(
            name="City Railway Station",
            landmark="Platform 1 Entrance & Prepaid Auto Stand",
            latitude=28.6428,
            longitude=77.2191,
            lighting_score=4.3,
            cleanliness_score=3.8,
            safety_score=4.2,
            rating_count=31,
            accessible=True,
        ),
        Stop(
            name="Central Bus Stand ISBT",
            landmark="Inter-State Bus Terminal Bay 4",
            latitude=28.6675,
            longitude=77.2282,
            lighting_score=4.1,
            cleanliness_score=3.7,
            safety_score=4.0,
            rating_count=27,
            accessible=True,
        ),
        Stop(
            name="IT Park Junction",
            landmark="Tech Corridor Gate & Metro Feeder Plaza",
            latitude=28.5632,
            longitude=77.2435,
            lighting_score=4.6,
            cleanliness_score=4.5,
            safety_score=4.6,
            rating_count=19,
            accessible=True,
        ),
        Stop(
            name="District Hospital",
            landmark="Emergency Trauma Gate & Jan Aushadhi Pharmacy",
            latitude=28.5672,
            longitude=77.2100,
            lighting_score=4.5,
            cleanliness_score=4.4,
            safety_score=4.7,
            rating_count=18,
            accessible=True,
        ),
        Stop(
            name="Main Market Chowk",
            landmark="Clock Tower & Student Book Bazaar",
            latitude=28.6139,
            longitude=77.2090,
            lighting_score=4.2,
            cleanliness_score=3.9,
            safety_score=4.1,
            rating_count=20,
            accessible=False,
        ),
    ]
    db.add_all(stops_seed)
    db.flush()
    stop_by_name = {s.name: s for s in stops_seed}

    # 2. 4 Multi-Modal Routes (2 City Buses + 2 Suburban / Local Trains)
    routes_seed = [
        Route(
            mode="bus",
            label="Bus 101 • Campus Express",
            fare_note="₹15 base · 50% Student Pass discount · Low-floor AC",
            base_fare=15.0,
            per_stop_fare=2.5,
            accessible=True,
        ),
        Route(
            mode="bus",
            label="Bus 204 • ISBT & Hospital Link",
            fare_note="₹20 base · 50% Student Pass · UPI/Cash accepted",
            base_fare=20.0,
            per_stop_fare=3.0,
            accessible=True,
        ),
        Route(
            mode="train",
            label="MEMU-04 • City Suburban Local",
            fare_note="₹10 base UTS local · 50% Student Pass · Reserved Ladies Coach",
            base_fare=10.0,
            per_stop_fare=2.0,
            accessible=True,
        ),
        Route(
            mode="train",
            label="EXP-118 • Tech & Night Shuttle Rail",
            fare_note="₹20 base rapid rail · Guarded night coaches · 50% Student Pass",
            base_fare=20.0,
            per_stop_fare=3.0,
            accessible=False,
        ),
    ]
    db.add_all(routes_seed)
    db.flush()

    route_stop_timings = {
        routes_seed[0].id: [
            ("Hostel Block A", "08:00 AM", "08:02 AM"),
            ("Central Library", "08:07 AM", "08:09 AM"),
            ("Main Campus Gate 1", "08:15 AM", "08:18 AM"),
            ("IT Park Junction", "08:30 AM", "08:32 AM"),
            ("Central Bus Stand ISBT", "08:48 AM", "08:50 AM"),
        ],
        routes_seed[1].id: [
            ("Main Campus Gate 1", "08:25 AM", "08:27 AM"),
            ("District Hospital", "08:37 AM", "08:39 AM"),
            ("Main Market Chowk", "08:50 AM", "08:52 AM"),
            ("Central Bus Stand ISBT", "09:05 AM", "09:08 AM"),
            ("City Railway Station", "09:18 AM", "09:20 AM"),
        ],
        routes_seed[2].id: [
            ("Main Campus Gate 1", "07:50 AM", "07:52 AM"),
            ("IT Park Junction", "08:04 AM", "08:06 AM"),
            ("City Railway Station", "08:22 AM", "08:25 AM"),
            ("Central Bus Stand ISBT", "08:34 AM", "08:36 AM"),
        ],
        routes_seed[3].id: [
            ("City Railway Station", "06:30 PM", "06:32 PM"),
            ("Main Market Chowk", "06:41 PM", "06:43 PM"),
            ("District Hospital", "06:54 PM", "06:56 PM"),
            ("Main Campus Gate 1", "07:08 PM", "07:10 PM"),
            ("Hostel Block A", "07:18 PM", "07:20 PM"),
        ],
    }

    for route_id, entries in route_stop_timings.items():
        for seq_idx, (stop_name, arr, dep) in enumerate(entries, start=1):
            db.add(
                RouteStop(
                    route_id=route_id,
                    stop_id=stop_by_name[stop_name].id,
                    sequence=seq_idx,
                    arrival_time=arr,
                    departure_time=dep,
                )
            )

    # 3. Static Weekday & Weekend Departures with Crowd Indicator Tags
    db.add_all(
        [
            Departure(route_id=routes_seed[0].id, weekday="Mon-Fri", time="08:00 AM", crowd_level="Crowded"),
            Departure(route_id=routes_seed[0].id, weekday="Mon-Fri", time="09:15 AM", crowd_level="Moderate"),
            Departure(route_id=routes_seed[0].id, weekday="Mon-Fri", time="01:30 PM", crowd_level="Less Crowded"),
            Departure(route_id=routes_seed[0].id, weekday="Mon-Fri", time="05:15 PM", crowd_level="Crowded"),
            Departure(route_id=routes_seed[0].id, weekday="Sat-Sun", time="09:30 AM", crowd_level="Less Crowded"),
            Departure(route_id=routes_seed[0].id, weekday="Sat-Sun", time="04:30 PM", crowd_level="Moderate"),

            Departure(route_id=routes_seed[1].id, weekday="Mon-Fri", time="08:25 AM", crowd_level="Moderate"),
            Departure(route_id=routes_seed[1].id, weekday="Mon-Fri", time="10:45 AM", crowd_level="Less Crowded"),
            Departure(route_id=routes_seed[1].id, weekday="Mon-Fri", time="04:45 PM", crowd_level="Crowded"),
            Departure(route_id=routes_seed[1].id, weekday="Sat-Sun", time="10:00 AM", crowd_level="Less Crowded"),
            Departure(route_id=routes_seed[1].id, weekday="Sat-Sun", time="05:30 PM", crowd_level="Moderate"),

            Departure(route_id=routes_seed[2].id, weekday="Mon-Fri", time="07:50 AM", crowd_level="Crowded"),
            Departure(route_id=routes_seed[2].id, weekday="Mon-Fri", time="11:10 AM", crowd_level="Less Crowded"),
            Departure(route_id=routes_seed[2].id, weekday="Mon-Fri", time="05:40 PM", crowd_level="Crowded"),
            Departure(route_id=routes_seed[2].id, weekday="Sat-Sun", time="09:10 AM", crowd_level="Moderate"),
            Departure(route_id=routes_seed[2].id, weekday="Sat-Sun", time="06:15 PM", crowd_level="Less Crowded"),

            Departure(route_id=routes_seed[3].id, weekday="Mon-Fri", time="06:30 PM", crowd_level="Moderate"),
            Departure(route_id=routes_seed[3].id, weekday="Mon-Fri", time="08:15 PM", crowd_level="Less Crowded"),
            Departure(route_id=routes_seed[3].id, weekday="Mon-Fri", time="09:45 PM", crowd_level="Less Crowded"),
            Departure(route_id=routes_seed[3].id, weekday="Sat-Sun", time="07:30 PM", crowd_level="Moderate"),
            Departure(route_id=routes_seed[3].id, weekday="Sat-Sun", time="09:15 PM", crowd_level="Less Crowded"),
        ]
    )

    # 4. Sample Lost & Found Entries
    db.add_all(
        [
            LostAndFound(
                type="Found",
                item_name="University Student ID & NCMC Smart Card",
                route_or_stop="Bus 101 • Main Campus Gate 1",
                date="2026-12-08",
                contact="Main Gate Security Desk (Ext. 102)",
            ),
            LostAndFound(
                type="Lost",
                item_name="Navy Blue Laptop Sleeve & Lab Notebook",
                route_or_stop="MEMU-04 • City Railway Station",
                date="2026-12-07",
                contact="lostfound@campus-transit.example",
            ),
        ]
    )

    # 5. Sample Feedback Entries
    db.add_all(
        [
            Feedback(
                user_name="Ananya Verma",
                category="Route Accuracy",
                rating=5,
                message="Bus 101 and MEMU-04 transfer timings at Main Campus Gate 1 were spot on.",
            ),
            Feedback(
                user_name="Rohan Kulkarni",
                category="Schedule Clarity",
                rating=4,
                message="Crowd indicator badges helped me pick the 09:15 AM less crowded shuttle.",
            ),
        ]
    )

    # 6. Emergency Contacts (112, 108, 1091, 139, Campus Security)
    db.add_all(
        [
            EmergencyContact(
                service_name="National Emergency Police",
                phone_number="112",
                category="Police",
                verified=True,
            ),
            EmergencyContact(
                service_name="Medical Ambulance Helpline",
                phone_number="108",
                category="Medical",
                verified=True,
            ),
            EmergencyContact(
                service_name="Women Safety Helpline",
                phone_number="1091",
                category="Women Safety",
                verified=True,
            ),
            EmergencyContact(
                service_name="Indian Railways Rail Madad",
                phone_number="139",
                category="Rail Helpline",
                verified=True,
            ),
            EmergencyContact(
                service_name="Campus Security Control Room",
                phone_number="+91-11-2659-1000",
                category="Campus Security",
                verified=True,
            ),
        ]
    )

    # 7. Global Transit & Safety Notifications
    db.add_all(
        [
            Notification(
                user_id=None,
                title="Evening Platform Safety Reminder",
                message="EXP-118 Night Shuttle departs from Platform 2 near the CISF help booth after 6:30 PM.",
                severity="info",
                is_read=False,
            ),
            Notification(
                user_id=None,
                title="Peak Hour Crowding Notice (Bus 101)",
                message="08:00 AM Bus 101 typically runs crowded; consider the 09:15 AM departure or MEMU-04 rail link.",
                severity="warning",
                is_read=False,
            ),
        ]
    )

    db.commit()
