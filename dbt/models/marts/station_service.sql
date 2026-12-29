-- Trains per hour, for the station panel.
-- Grain: one station, line, direction (headsign) and hour.
SELECT
    station_id,
    line,
    headsign,
    departure_hour AS hour,
    COUNT(*) AS trains
FROM {{ ref('fct_departures') }}
GROUP BY station_id, line, headsign, departure_hour
