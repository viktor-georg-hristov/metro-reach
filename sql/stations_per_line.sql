SELECT r.route_id, COUNT(DISTINCT s.parent_station) AS station_count
FROM raw.routes r
JOIN raw.trips t ON r.route_id = t.route_id
JOIN raw.stop_times st ON t.trip_id = st.trip_id
JOIN raw.stops s ON st.stop_id = s.stop_id
WHERE r.route_type = '1'
GROUP BY r.route_id;
