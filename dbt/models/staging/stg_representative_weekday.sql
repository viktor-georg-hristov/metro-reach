-- One row: the normal weekday. Same rule as sql/representative_weekday.sql:
-- the earliest date with the most common number of metro trips.
WITH trip_counts AS (
    SELECT cd.service_date, COUNT(*) AS trip_count
    FROM {{ ref('stg_calendar_dates') }} cd
    JOIN {{ ref('stg_trips') }} t ON t.service_id = cd.service_id
    GROUP BY cd.service_date
),

normal_num AS (
    SELECT trip_count
    FROM trip_counts
    GROUP BY trip_count
    ORDER BY COUNT(*) DESC, trip_count DESC
    LIMIT 1
)

SELECT MIN(service_date) AS service_date
FROM trip_counts
WHERE trip_count = (SELECT trip_count FROM normal_num)
