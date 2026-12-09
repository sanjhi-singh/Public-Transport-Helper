from sqlalchemy.orm import Session

from models import (
    Departure,
    EmergencyContact,
    Feedback,
    LostAndFound,
    Route,
    RouteStop,
    Stop,
)


def seed_database(db: Session) -> None:
    """Populate realistic Indian university campus and city transit data on first startup."""
    if db.query(Stop).count() > 0:
        return

    # 1. 8 Indian University & City Bus Stops
    stops_seed = [
        Stop(
            name="Main Campus Gate 1",
            landmark="University Main Entrance & Security Desk",
            lighting_score=4.8,
            cleanliness_score=4.5,
            safety_score=4.9,
            rating_count=18,
            accessible=True,
        ),
        Stop(
            name="Central Library",
            landmark="Academic Quad & 24x7 Reading Hall",
            lighting_score=4.7,
            cleanliness_score=4.8,
            safety_score=4.8,
            rating_count=14,
            accessible=True,
        ),
        Stop(
            name="Hostel Block A",
            landmark="Student Residences & Central Dining Mess",
            lighting_score=4.4,
            cleanliness_score=4.2,
            safety_score=4.5,
            rating_count=11,
            accessible=True,
        ),
        Stop(
            name="City Railway Station",
            landmark="Platform 1 Entrance & Prepaid Auto Stand",
            lighting_score=4.3,
            cleanliness_score=3.8,
            safety_score=4.2,
            rating_count=22,
            accessible=True,
        ),
        Stop(
            name="Central Bus Stand (ISBT)",
            landmark="Inter-State Bus Terminal Bay 4",
            lighting_score=4.1,
            cleanliness_score=3.7,
            safety_score=4.0,
            rating_count=19,
            accessible=True,
        ),
        Stop(
            name="IT Park Junction",
            landmark="Tech Corridor Gate & Metro Feeder Plaza",
            lighting_score=4.6,
            cleanliness_score=4.5,
            safety_score=4.6,
            rating_count=15,
            accessible=True,
        ),
        Stop(
            name="District Hospital",
            landmark="Emergency Trauma Gate & Jan Aushadhi Pharmacy",
            lighting_score=4.5,
            cleanliness_score=4.3,
            safety_score=4.6,
            rating_count=12,
            accessible=True,
        ),
        Stop(
            name="Main Market Chowk",
            landmark="Clock Tower & Student Book Bazaar",
            lighting_score=4.2,
            cleanliness_score=3.9,
            safety_score=4.1,
            rating_count=16,
            accessible=False,
        ),
    ]
    db.add_all(stops_seed)
    db.flush()

    stop_by_name = {s.name: s for s in stops_seed}

    # 2. 4 Campus & City Bus Routes
    routes_seed = [
        Route(
            label="Route 101 • Campus Express",
            fare_note="₹15 standard · Free with University Student ID Pass",
            base_fare=15.0,
            accessible=True,
        ),
        Route(
            label="Route 204 • Station & ISBT Link",
            fare_note="₹20 flat fare · ₹10 with Student Pass · UPI/Cash accepted",
            base_fare=20.0,
            accessible=True,
        ),
        Route(
            label="Route 308 • IT Park & Hospital Shuttle",
            fare_note="₹25 AC Low-Floor · ₹12 with Student Pass",
            base_fare=25.0,
            accessible=True,
        ),
        Route(
            label="Route 412 • Market & Hostel Night Loop",
            fare_note="₹15 evening/night loop · Guarded campus shuttle",
            base_fare=15.0,
            accessible=False,
        ),
    ]
    db.add_all(routes_seed)
    db.flush()

    route_sequences = {
        routes_seed[0].id: [
            "Hostel Block A",
            "Central Library",
            "Main Campus Gate 1",
            "IT Park Junction",
            "City Railway Station",
        ],
        routes_seed[1].id: [
            "Main Campus Gate 1",
            "District Hospital",
            "Main Market Chowk",
            "Central Bus Stand (ISBT)",
            "City Railway Station",
        ],
        routes_seed[2].id: [
            "Hostel Block A",
            "Main Campus Gate 1",
            "District Hospital",
            "IT Park Junction",
            "Central Bus Stand (ISBT)",
        ],
        routes_seed[3].id: [
            "City Railway Station",
            "Main Market Chowk",
            "Main Campus Gate 1",
            "Central Library",
            "Hostel Block A",
        ],
    }

    for route_id, stop_names in route_sequences.items():
        for seq_idx, stop_name in enumerate(stop_names, start=1):
            db.add(
                RouteStop(
                    route_id=route_id,
                    stop_id=stop_by_name[stop_name].id,
                    sequence=seq_idx,
                )
            )

    # 3. Weekday & Weekend Departures with Crowd Levels
    departures_seed = [
        # Route 101
        Departure(route_id=routes_seed[0].id, weekday="Mon-Fri", time="07:45 AM", crowd_level="Less Crowded"),
        Departure(route_id=routes_seed[0].id, weekday="Mon-Fri", time="08:30 AM", crowd_level="Crowded"),
        Departure(route_id=routes_seed[0].id, weekday="Mon-Fri", time="09:15 AM", crowd_level="Moderate"),
        Departure(route_id=routes_seed[0].id, weekday="Mon-Fri", time="01:30 PM", crowd_level="Less Crowded"),
        Departure(route_id=routes_seed[0].id, weekday="Mon-Fri", time="05:15 PM", crowd_level="Crowded"),
        Departure(route_id=routes_seed[0].id, weekday="Sat-Sun", time="09:00 AM", crowd_level="Less Crowded"),
        Departure(route_id=routes_seed[0].id, weekday="Sat-Sun", time="12:30 PM", crowd_level="Moderate"),
        Departure(route_id=routes_seed[0].id, weekday="Sat-Sun", time="05:30 PM", crowd_level="Moderate"),

        # Route 204
        Departure(route_id=routes_seed[1].id, weekday="Mon-Fri", time="07:30 AM", crowd_level="Moderate"),
        Departure(route_id=routes_seed[1].id, weekday="Mon-Fri", time="08:45 AM", crowd_level="Crowded"),
        Departure(route_id=routes_seed[1].id, weekday="Mon-Fri", time="11:30 AM", crowd_level="Less Crowded"),
        Departure(route_id=routes_seed[1].id, weekday="Mon-Fri", time="04:45 PM", crowd_level="Crowded"),
        Departure(route_id=routes_seed[1].id, weekday="Sat-Sun", time="09:30 AM", crowd_level="Less Crowded"),
        Departure(route_id=routes_seed[1].id, weekday="Sat-Sun", time="04:00 PM", crowd_level="Moderate"),

        # Route 308
        Departure(route_id=routes_seed[2].id, weekday="Mon-Fri", time="08:00 AM", crowd_level="Moderate"),
        Departure(route_id=routes_seed[2].id, weekday="Mon-Fri", time="09:00 AM", crowd_level="Crowded"),
        Departure(route_id=routes_seed[2].id, weekday="Mon-Fri", time="02:00 PM", crowd_level="Less Crowded"),
        Departure(route_id=routes_seed[2].id, weekday="Mon-Fri", time="06:15 PM", crowd_level="Crowded"),
        Departure(route_id=routes_seed[2].id, weekday="Sat-Sun", time="10:00 AM", crowd_level="Less Crowded"),
        Departure(route_id=routes_seed[2].id, weekday="Sat-Sun", time="06:00 PM", crowd_level="Moderate"),

        # Route 412
        Departure(route_id=routes_seed[3].id, weekday="Mon-Fri", time="06:30 PM", crowd_level="Moderate"),
        Departure(route_id=routes_seed[3].id, weekday="Mon-Fri", time="08:00 PM", crowd_level="Less Crowded"),
        Departure(route_id=routes_seed[3].id, weekday="Mon-Fri", time="09:30 PM", crowd_level="Less Crowded"),
        Departure(route_id=routes_seed[3].id, weekday="Sat-Sun", time="07:00 PM", crowd_level="Moderate"),
        Departure(route_id=routes_seed[3].id, weekday="Sat-Sun", time="09:00 PM", crowd_level="Less Crowded"),
    ]
    db.add_all(departures_seed)

    # 4. Sample Lost & Found Reports
    db.add_all(
        [
            LostAndFound(
                type="Found",
                item_name="University Student ID & Bus Smart Card",
                route_or_stop="Route 101 • Main Campus Gate 1",
                date="2026-12-08",
                contact="Main Gate Security Desk (Ext. 102)",
                status="Active",
            ),
            LostAndFound(
                type="Lost",
                item_name="Navy Blue Laptop Sleeve & Lab Notebook",
                route_or_stop="Route 204 • City Railway Station",
                date="2026-12-07",
                contact="lostfound@campus-transit.example",
                status="Active",
            ),
        ]
    )

    # 5. Sample Commuter Feedback
    db.add_all(
        [
            Feedback(
                user_name="Ananya Verma",
                category="Route Accuracy",
                rating=5,
                message="Route 101 stop order between Hostel Block A and IT Park Junction matches the morning shuttle timing.",
            ),
            Feedback(
                user_name="Rohan Kulkarni",
                category="Schedule Clarity",
                rating=4,
                message="Crowd tags on the 08:30 AM departure helped me pick the 09:15 AM bus instead.",
            ),
            Feedback(
                user_name="Meera Nair",
                category="Website Usability",
                rating=5,
                message="High-contrast mode is crisp in bright sunlight while waiting at Main Campus Gate 1.",
            ),
        ]
    )

    # 6. Emergency Help Contacts (112, 108, 1091, Campus Security)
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
                service_name="Campus Security Control Room",
                phone_number="+91-11-2659-1000",
                category="Campus Security",
                verified=True,
            ),
        ]
    )

    db.commit()
