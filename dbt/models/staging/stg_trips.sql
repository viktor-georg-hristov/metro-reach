-- One row per metro trip.
SELECT
    t.trip_id,
    t.route_id,
    t.service_id,
    t.trip_headsign AS headsign
FROM {{ source('raw', 'trips') }} t
JOIN {{ ref('stg_routes') }} r ON r.route_id = t.route_id
