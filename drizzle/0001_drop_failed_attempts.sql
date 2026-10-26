-- The kiosk/login lockout feature was removed; drop its table.
DROP TABLE IF EXISTS "failed_attempts";
