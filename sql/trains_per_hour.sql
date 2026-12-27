WITH trip_counts AS (
    SELECT date, COUNT(*) AS trip_count
    FROM raw.calendar_dates
    JOIN raw.trips ON raw.trips.service_id = raw.calendar_dates.service_id
    JOIN raw.routes ON raw.routes.route_id = raw.trips.route_id
    WHERE route_type = '1'
    GROUP BY date
),
normal_num AS (
    SELECT trip_count
    FROM trip_counts
    GROUP BY trip_count
    ORDER BY COUNT(*) DESC, trip_count DESC
    LIMIT 1
),

normal_day AS (
    SELECT date
    FROM trip_counts
    WHERE trip_count = (SELECT trip_count FROM normal_num)
    ORDER BY date
    LIMIT 1
)

SELECT r.route_id, st.stop_id, t.trip_headsign, left(st.departure_time, 2) AS hour, COUNT(*) AS trains 
FROM raw.routes r
JOIN raw.trips t ON r.route_id = t.route_id
JOIN raw.stop_times st ON t.trip_id = st.trip_id
JOIN raw.calendar_dates cd ON t.service_id = cd.service_id
WHERE route_type = '1'
  AND cd.date = (SELECT date FROM normal_day)
  AND cd.exception_type = '1'
GROUP BY r.route_id, st.stop_id, left(st.departure_time, 2), trip_headsign
ORDER BY r.route_id, st.stop_id, hour, trip_headsign;
