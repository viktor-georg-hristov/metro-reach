SELECT route_id, route_short_name, route_long_name
FROM raw.routes
WHERE route_type = '1';