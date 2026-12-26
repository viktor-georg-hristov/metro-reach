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
)

SELECT date
FROM trip_counts
WHERE trip_count = (SELECT trip_count FROM normal_num)
ORDER BY date
LIMIT 1;