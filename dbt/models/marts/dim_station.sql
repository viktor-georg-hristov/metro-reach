-- One row per station, with the lines that stop there on any day.
WITH station_lines AS (
    SELECT
        s.station_id,
        array_agg(DISTINCT r.line ORDER BY r.line) AS lines
    FROM {{ ref('stg_stop_times') }} st
    JOIN {{ ref('stg_trips') }} t ON t.trip_id = st.trip_id
    JOIN {{ ref('stg_routes') }} r ON r.route_id = t.route_id
    JOIN {{ ref('stg_stops') }} s ON s.stop_id = st.stop_id
    GROUP BY s.station_id
)

SELECT
    st.station_id,
    st.name,
    sl.lines,
    st.geom
FROM {{ source('python', 'stations') }} st
JOIN station_lines sl ON sl.station_id = st.station_id
