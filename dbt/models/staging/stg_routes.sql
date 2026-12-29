-- One row per metro line. Every other staging model starts from this filter.
SELECT
    route_id,
    COALESCE(route_short_name, route_id) AS line
FROM {{ source('raw', 'routes') }}
WHERE route_type = '1'
