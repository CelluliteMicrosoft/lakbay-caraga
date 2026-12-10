-- =============================================================================
-- Lakbay Caraga | CHECK constraints + expression/partial indexes
-- Prisma cannot declare these. Apply AFTER the initial migration:
--   1. npx prisma migrate dev --name init
--   2. npx prisma migrate dev --create-only --name add_check_constraints
--   3. paste this file into the generated migration.sql, then
--      npx prisma migrate dev
-- Constraint names are explicit so they are easy to map to 409/400 responses.
-- =============================================================================

-- users: lowercase email, case-insensitive uniqueness
ALTER TABLE users ADD CONSTRAINT users_email_lowercase_chk CHECK (email = lower(email));

-- destinations
ALTER TABLE destinations ADD CONSTRAINT destinations_capacity_chk  CHECK (capacity > 0);
ALTER TABLE destinations ADD CONSTRAINT destinations_latitude_chk  CHECK (latitude  IS NULL OR latitude  BETWEEN -90  AND 90);
ALTER TABLE destinations ADD CONSTRAINT destinations_longitude_chk CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180);

-- fees
ALTER TABLE fees ADD CONSTRAINT fees_amount_php_chk CHECK (amount_php >= 0);

-- tour_packages
ALTER TABLE tour_packages ADD CONSTRAINT tour_packages_duration_chk     CHECK (duration_days >= 1);
ALTER TABLE tour_packages ADD CONSTRAINT tour_packages_prices_chk       CHECK (price_with_food >= 0 AND price_without_food >= 0);
ALTER TABLE tour_packages ADD CONSTRAINT tour_packages_group_size_chk   CHECK (min_group_size >= 1 AND max_group_size >= min_group_size);
ALTER TABLE tour_packages ADD CONSTRAINT tour_packages_cutoff_chk       CHECK (cancellation_cutoff_hours >= 0);
ALTER TABLE tour_packages ADD CONSTRAINT tour_packages_dp_percent_chk   CHECK (down_payment_percent BETWEEN 0 AND 100);

-- package_destinations
ALTER TABLE package_destinations ADD CONSTRAINT package_destinations_order_chk CHECK (stop_order >= 1 AND day_number >= 1);

-- tour_schedules
ALTER TABLE tour_schedules ADD CONSTRAINT tour_schedules_slots_chk CHECK (max_slots > 0);

-- bookings
ALTER TABLE bookings ADD CONSTRAINT bookings_guests_chk CHECK (guests >= 1);
ALTER TABLE bookings ADD CONSTRAINT bookings_amounts_chk
  CHECK (down_payment_amount >= 0 AND (total_amount IS NULL OR (total_amount >= 0 AND down_payment_amount <= total_amount)));
-- exactly one booking target: a destination visit OR a tour package
ALTER TABLE bookings ADD CONSTRAINT bookings_one_target_chk
  CHECK ((destination_id IS NOT NULL)::int + (tour_package_id IS NOT NULL)::int = 1);
-- Joiners must point at a scheduled departure; schedules only apply to tour packages
ALTER TABLE bookings ADD CONSTRAINT bookings_joiner_schedule_chk
  CHECK (booking_category <> 'Joiner' OR tour_schedule_id IS NOT NULL);
ALTER TABLE bookings ADD CONSTRAINT bookings_schedule_needs_package_chk
  CHECK (tour_schedule_id IS NULL OR tour_package_id IS NOT NULL);
-- a booking needs an account holder unless it is a walk-in (which then needs a name)
ALTER TABLE bookings ADD CONSTRAINT bookings_owner_or_walkin_chk
  CHECK (user_id IS NOT NULL OR (is_walk_in AND walk_in_name IS NOT NULL));
-- paid flag and timestamp stay consistent
ALTER TABLE bookings ADD CONSTRAINT bookings_dp_paid_chk
  CHECK (down_payment_paid OR down_payment_paid_at IS NULL);

-- inquiries
ALTER TABLE inquiries ADD CONSTRAINT inquiries_name_len_chk    CHECK (char_length(name) BETWEEN 2 AND 60);
ALTER TABLE inquiries ADD CONSTRAINT inquiries_message_len_chk CHECK (char_length(message) BETWEEN 10 AND 500);

-- reviews: rating 1-5, and exactly one target (destination XOR tour package)
ALTER TABLE reviews ADD CONSTRAINT reviews_rating_chk CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE reviews ADD CONSTRAINT reviews_one_target_chk
  CHECK ((destination_id IS NOT NULL)::int + (tour_package_id IS NOT NULL)::int = 1);

-- Useful partial indexes
CREATE INDEX bookings_active_capacity_idx ON bookings (destination_id, visit_date) WHERE status IN ('Pending', 'Confirmed');
CREATE INDEX bookings_open_deadline_idx   ON bookings (cancellation_deadline)     WHERE status IN ('Pending', 'Confirmed');
CREATE INDEX destinations_active_idx      ON destinations (municipality_id)       WHERE status = 'active';
