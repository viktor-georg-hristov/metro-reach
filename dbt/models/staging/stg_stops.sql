-- One row per platform, with the station it belongs to.
SELECT
    stop_id,
    parent_station AS station_id
FROM {{ source('raw', 'stops') }}
WHERE parent_station IS NOT NULL
