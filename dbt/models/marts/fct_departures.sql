-- Grain: one scheduled metro departure = one trip leaving one station
-- on the representative weekday.
WITH stops_in_order AS (
    SELECT
        trip_id,
        stop_id,
        stop_sequence,
        departure_seconds,
        MAX(stop_sequence) OVER (PARTITION BY trip_id) AS last_stop
    FROM {{ ref('stg_stop_times') }}
)

SELECT
    st.trip_id || '-' || st.stop_sequence AS departure_id,
    st.trip_id,
    s.station_id,
    r.line,
    t.headsign,
    cd.service_date,
    st.departure_seconds,
    st.departure_seconds / 3600 AS departure_hour
FROM stops_in_order st
JOIN {{ ref('stg_trips') }} t ON t.trip_id = st.trip_id
JOIN {{ ref('stg_routes') }} r ON r.route_id = t.route_id
JOIN {{ ref('stg_stops') }} s ON s.stop_id = st.stop_id
JOIN {{ ref('stg_calendar_dates') }} cd ON cd.service_id = t.service_id
WHERE cd.service_date = (SELECT service_date FROM {{ ref('stg_representative_weekday') }})
  -- A train ends its trip at the last stop, so nobody can board there.
  AND st.stop_sequence < st.last_stop
