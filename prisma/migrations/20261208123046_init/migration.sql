-- CreateEnum
CREATE TYPE "spot_status" AS ENUM ('active', 'inactive');

-- CreateEnum
CREATE TYPE "tip_kind" AS ENUM ('highlight', 'tip');

-- CreateEnum
CREATE TYPE "booking_status" AS ENUM ('Pending', 'Confirmed', 'Cancelled', 'Completed');

-- CreateEnum
CREATE TYPE "inquiry_topic" AS ENUM ('Fees', 'Hours', 'Transport', 'Guide', 'Other');

-- CreateEnum
CREATE TYPE "inquiry_status" AS ENUM ('open', 'answered', 'closed');

-- CreateEnum
CREATE TYPE "tour_type" AS ENUM ('Land Tour', 'Island Hopping', 'Combined');

-- CreateEnum
CREATE TYPE "booking_category" AS ENUM ('Solo', 'Group', 'Joiner');

-- CreateEnum
CREATE TYPE "verification_status" AS ENUM ('Pending', 'Verified', 'Rejected');

-- CreateEnum
CREATE TYPE "schedule_status" AS ENUM ('Open', 'Full', 'Cancelled', 'Completed');

-- CreateTable
CREATE TABLE "roles" (
    "role_id" SMALLSERIAL NOT NULL,
    "role_name" VARCHAR(30) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("role_id")
);

-- CreateTable
CREATE TABLE "users" (
    "user_id" SERIAL NOT NULL,
    "role_id" SMALLINT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(100) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "session_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" INTEGER NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("session_id")
);

-- CreateTable
CREATE TABLE "provinces" (
    "province_id" SERIAL NOT NULL,
    "province_name" VARCHAR(60) NOT NULL,

    CONSTRAINT "provinces_pkey" PRIMARY KEY ("province_id")
);

-- CreateTable
CREATE TABLE "municipalities" (
    "municipality_id" SERIAL NOT NULL,
    "province_id" INTEGER NOT NULL,
    "municipality_name" VARCHAR(80) NOT NULL,

    CONSTRAINT "municipalities_pkey" PRIMARY KEY ("municipality_id")
);

-- CreateTable
CREATE TABLE "categories" (
    "category_id" SERIAL NOT NULL,
    "category_name" VARCHAR(50) NOT NULL,
    "description" VARCHAR(255),

    CONSTRAINT "categories_pkey" PRIMARY KEY ("category_id")
);

-- CreateTable
CREATE TABLE "destinations" (
    "destination_id" SERIAL NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "municipality_id" INTEGER NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "summary" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "best_time" VARCHAR(100),
    "getting_there" TEXT,
    "image_url" VARCHAR(255) NOT NULL,
    "image_alt" VARCHAR(255) NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 100,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "status" "spot_status" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "destinations_pkey" PRIMARY KEY ("destination_id")
);

-- CreateTable
CREATE TABLE "destination_categories" (
    "destination_id" INTEGER NOT NULL,
    "category_id" INTEGER NOT NULL,

    CONSTRAINT "destination_categories_pkey" PRIMARY KEY ("destination_id","category_id")
);

-- CreateTable
CREATE TABLE "fees" (
    "fee_id" SERIAL NOT NULL,
    "destination_id" INTEGER NOT NULL,
    "label" VARCHAR(60) NOT NULL,
    "amount_php" DECIMAL(8,2) NOT NULL,

    CONSTRAINT "fees_pkey" PRIMARY KEY ("fee_id")
);

-- CreateTable
CREATE TABLE "opening_hours" (
    "hours_id" SERIAL NOT NULL,
    "destination_id" INTEGER NOT NULL,
    "days" VARCHAR(60) NOT NULL,
    "opens_closes" VARCHAR(60) NOT NULL,

    CONSTRAINT "opening_hours_pkey" PRIMARY KEY ("hours_id")
);

-- CreateTable
CREATE TABLE "highlight_tips" (
    "tip_id" SERIAL NOT NULL,
    "destination_id" INTEGER NOT NULL,
    "kind" "tip_kind" NOT NULL,
    "text" VARCHAR(255) NOT NULL,

    CONSTRAINT "highlight_tips_pkey" PRIMARY KEY ("tip_id")
);

-- CreateTable
CREATE TABLE "favorites" (
    "user_id" INTEGER NOT NULL,
    "destination_id" INTEGER NOT NULL,
    "saved_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("user_id","destination_id")
);

-- CreateTable
CREATE TABLE "tour_packages" (
    "tour_package_id" SERIAL NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "summary" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "tour_type" "tour_type" NOT NULL,
    "duration_days" INTEGER NOT NULL DEFAULT 1,
    "price_with_food" DECIMAL(10,2) NOT NULL,
    "price_without_food" DECIMAL(10,2) NOT NULL,
    "min_group_size" INTEGER NOT NULL DEFAULT 1,
    "max_group_size" INTEGER NOT NULL,
    "cancellation_cutoff_hours" INTEGER NOT NULL DEFAULT 48,
    "down_payment_percent" DECIMAL(5,2) NOT NULL DEFAULT 30,
    "image_url" VARCHAR(255) NOT NULL,
    "image_alt" VARCHAR(255) NOT NULL,
    "status" "spot_status" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tour_packages_pkey" PRIMARY KEY ("tour_package_id")
);

-- CreateTable
CREATE TABLE "package_destinations" (
    "tour_package_id" INTEGER NOT NULL,
    "destination_id" INTEGER NOT NULL,
    "stop_order" INTEGER NOT NULL,
    "day_number" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "package_destinations_pkey" PRIMARY KEY ("tour_package_id","destination_id")
);

-- CreateTable
CREATE TABLE "package_inclusions" (
    "inclusion_id" SERIAL NOT NULL,
    "tour_package_id" INTEGER NOT NULL,
    "item" VARCHAR(100) NOT NULL,
    "is_included" BOOLEAN NOT NULL DEFAULT true,
    "notes" VARCHAR(255),

    CONSTRAINT "package_inclusions_pkey" PRIMARY KEY ("inclusion_id")
);

-- CreateTable
CREATE TABLE "tour_schedules" (
    "schedule_id" SERIAL NOT NULL,
    "tour_package_id" INTEGER NOT NULL,
    "departure_date" DATE NOT NULL,
    "max_slots" INTEGER NOT NULL,
    "open_for_joiners" BOOLEAN NOT NULL DEFAULT true,
    "status" "schedule_status" NOT NULL DEFAULT 'Open',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tour_schedules_pkey" PRIMARY KEY ("schedule_id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "booking_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" INTEGER,
    "destination_id" INTEGER,
    "tour_package_id" INTEGER,
    "tour_schedule_id" INTEGER,
    "booking_category" "booking_category" NOT NULL DEFAULT 'Solo',
    "visit_date" DATE NOT NULL,
    "guests" INTEGER NOT NULL,
    "include_food" BOOLEAN NOT NULL DEFAULT false,
    "allergies" VARCHAR(255),
    "status" "booking_status" NOT NULL DEFAULT 'Pending',
    "total_amount" DECIMAL(10,2),
    "down_payment_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "down_payment_paid" BOOLEAN NOT NULL DEFAULT false,
    "down_payment_paid_at" TIMESTAMPTZ,
    "is_walk_in" BOOLEAN NOT NULL DEFAULT false,
    "walk_in_name" VARCHAR(100),
    "walk_in_contact" VARCHAR(100),
    "verification_status" "verification_status" NOT NULL DEFAULT 'Pending',
    "verified_by_id" INTEGER,
    "verified_at" TIMESTAMPTZ,
    "cancellation_deadline" TIMESTAMPTZ,
    "cancelled_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("booking_id")
);

-- CreateTable
CREATE TABLE "inquiries" (
    "inquiry_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" INTEGER,
    "destination_id" INTEGER NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "email" VARCHAR(100) NOT NULL,
    "topic" "inquiry_topic" NOT NULL,
    "visit_date" DATE,
    "message" VARCHAR(500) NOT NULL,
    "status" "inquiry_status" NOT NULL DEFAULT 'open',
    "response" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("inquiry_id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "review_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "destination_id" INTEGER,
    "tour_package_id" INTEGER,
    "booking_id" UUID,
    "rating" SMALLINT NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("review_id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "log_id" BIGSERIAL NOT NULL,
    "user_id" INTEGER,
    "action" VARCHAR(50) NOT NULL,
    "table_name" VARCHAR(50) NOT NULL,
    "record_id" VARCHAR(45),
    "ip_address" VARCHAR(45),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("log_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_role_name_key" ON "roles"("role_name");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_id_idx" ON "users"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "provinces_province_name_key" ON "provinces"("province_name");

-- CreateIndex
CREATE INDEX "municipalities_province_id_idx" ON "municipalities"("province_id");

-- CreateIndex
CREATE UNIQUE INDEX "municipalities_province_id_municipality_name_key" ON "municipalities"("province_id", "municipality_name");

-- CreateIndex
CREATE UNIQUE INDEX "categories_category_name_key" ON "categories"("category_name");

-- CreateIndex
CREATE UNIQUE INDEX "destinations_slug_key" ON "destinations"("slug");

-- CreateIndex
CREATE INDEX "destinations_municipality_id_idx" ON "destinations"("municipality_id");

-- CreateIndex
CREATE INDEX "destinations_status_idx" ON "destinations"("status");

-- CreateIndex
CREATE INDEX "destination_categories_category_id_idx" ON "destination_categories"("category_id");

-- CreateIndex
CREATE UNIQUE INDEX "fees_destination_id_label_key" ON "fees"("destination_id", "label");

-- CreateIndex
CREATE INDEX "opening_hours_destination_id_idx" ON "opening_hours"("destination_id");

-- CreateIndex
CREATE INDEX "highlight_tips_destination_id_idx" ON "highlight_tips"("destination_id");

-- CreateIndex
CREATE INDEX "favorites_destination_id_idx" ON "favorites"("destination_id");

-- CreateIndex
CREATE UNIQUE INDEX "tour_packages_slug_key" ON "tour_packages"("slug");

-- CreateIndex
CREATE INDEX "tour_packages_tour_type_idx" ON "tour_packages"("tour_type");

-- CreateIndex
CREATE INDEX "tour_packages_status_idx" ON "tour_packages"("status");

-- CreateIndex
CREATE INDEX "tour_packages_price_without_food_idx" ON "tour_packages"("price_without_food");

-- CreateIndex
CREATE INDEX "package_destinations_destination_id_idx" ON "package_destinations"("destination_id");

-- CreateIndex
CREATE UNIQUE INDEX "package_destinations_tour_package_id_stop_order_key" ON "package_destinations"("tour_package_id", "stop_order");

-- CreateIndex
CREATE UNIQUE INDEX "package_inclusions_tour_package_id_item_key" ON "package_inclusions"("tour_package_id", "item");

-- CreateIndex
CREATE INDEX "tour_schedules_departure_date_idx" ON "tour_schedules"("departure_date");

-- CreateIndex
CREATE INDEX "tour_schedules_status_idx" ON "tour_schedules"("status");

-- CreateIndex
CREATE UNIQUE INDEX "tour_schedules_tour_package_id_departure_date_key" ON "tour_schedules"("tour_package_id", "departure_date");

-- CreateIndex
CREATE INDEX "bookings_user_id_idx" ON "bookings"("user_id");

-- CreateIndex
CREATE INDEX "bookings_destination_id_visit_date_idx" ON "bookings"("destination_id", "visit_date");

-- CreateIndex
CREATE INDEX "bookings_tour_package_id_idx" ON "bookings"("tour_package_id");

-- CreateIndex
CREATE INDEX "bookings_tour_schedule_id_idx" ON "bookings"("tour_schedule_id");

-- CreateIndex
CREATE INDEX "bookings_status_idx" ON "bookings"("status");

-- CreateIndex
CREATE INDEX "bookings_cancellation_deadline_idx" ON "bookings"("cancellation_deadline");

-- CreateIndex
CREATE INDEX "inquiries_user_id_idx" ON "inquiries"("user_id");

-- CreateIndex
CREATE INDEX "inquiries_destination_id_idx" ON "inquiries"("destination_id");

-- CreateIndex
CREATE INDEX "inquiries_status_topic_idx" ON "inquiries"("status", "topic");

-- CreateIndex
CREATE INDEX "reviews_user_id_idx" ON "reviews"("user_id");

-- CreateIndex
CREATE INDEX "reviews_booking_id_idx" ON "reviews"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_destination_id_user_id_key" ON "reviews"("destination_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_tour_package_id_user_id_key" ON "reviews"("tour_package_id", "user_id");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_table_name_created_at_idx" ON "audit_logs"("table_name", "created_at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("role_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "municipalities" ADD CONSTRAINT "municipalities_province_id_fkey" FOREIGN KEY ("province_id") REFERENCES "provinces"("province_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "destinations" ADD CONSTRAINT "destinations_municipality_id_fkey" FOREIGN KEY ("municipality_id") REFERENCES "municipalities"("municipality_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "destination_categories" ADD CONSTRAINT "destination_categories_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("destination_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "destination_categories" ADD CONSTRAINT "destination_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("category_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fees" ADD CONSTRAINT "fees_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("destination_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opening_hours" ADD CONSTRAINT "opening_hours_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("destination_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "highlight_tips" ADD CONSTRAINT "highlight_tips_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("destination_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("destination_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_destinations" ADD CONSTRAINT "package_destinations_tour_package_id_fkey" FOREIGN KEY ("tour_package_id") REFERENCES "tour_packages"("tour_package_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_destinations" ADD CONSTRAINT "package_destinations_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("destination_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_inclusions" ADD CONSTRAINT "package_inclusions_tour_package_id_fkey" FOREIGN KEY ("tour_package_id") REFERENCES "tour_packages"("tour_package_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tour_schedules" ADD CONSTRAINT "tour_schedules_tour_package_id_fkey" FOREIGN KEY ("tour_package_id") REFERENCES "tour_packages"("tour_package_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("destination_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_tour_package_id_fkey" FOREIGN KEY ("tour_package_id") REFERENCES "tour_packages"("tour_package_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_tour_schedule_id_fkey" FOREIGN KEY ("tour_schedule_id") REFERENCES "tour_schedules"("schedule_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("destination_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("destination_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_tour_package_id_fkey" FOREIGN KEY ("tour_package_id") REFERENCES "tour_packages"("tour_package_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("booking_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
