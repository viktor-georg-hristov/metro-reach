SELECT s.parent_station AS station_id, s.stop_name AS name, ST_Transform(ST_SetSRID(ST_MakePoint(p.stop_lon::float, p.stop_lat::float), 4326), 32634) AS geom
FROM raw.routes r
JOIN raw.trips t ON r.route_id = t.route_id
JOIN raw.stop_times st ON t.trip_id = st.trip_id
JOIN raw.stops s ON st.stop_id = s.stop_id
JOIN raw.stops p ON s.parent_station = p.stop_id
WHERE r.route_type = '1'
GROUP BY station_id, name, p.stop_lat, p.stop_lon;