-- One row per metro trip and stop. Times become seconds after midnight,
-- so 24:10:00 (ten past midnight, same service day) is simply 87000.
SELECT
    st.trip_id,
    st.stop_id,
    st.stop_sequence::int AS stop_sequence,
    split_part(st.departure_time, ':', 1)::int * 3600
        + split_part(st.departure_time, ':', 2)::int * 60
        + split_part(st.departure_time, ':', 3)::int AS departure_seconds
FROM {{ source('raw', 'stop_times') }} st
JOIN {{ ref('stg_trips') }} t ON t.trip_id = st.trip_id
