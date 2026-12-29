-- One row per service and date it runs on. exception_type 1 = runs, 2 = cancelled.
SELECT
    service_id,
    to_date(date, 'YYYYMMDD') AS service_date
FROM {{ source('raw', 'calendar_dates') }}
WHERE exception_type = '1'
