-- Mindmap chủ đề Nói / Viết VSTEP (trước đây chỉ ở backend/content/vstep-mindmaps.json) — chỉ thêm bảng mới
CREATE TABLE IF NOT EXISTS "mindmaps" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "slug" VARCHAR(120) NOT NULL,
  "title_en" VARCHAR(200) NOT NULL,
  "title_vi" VARCHAR(200) NOT NULL,
  "description_en" TEXT NOT NULL DEFAULT '',
  "description_vi" TEXT NOT NULL DEFAULT '',
  "frame" VARCHAR(40) NOT NULL,
  "is_hot" BOOLEAN NOT NULL DEFAULT false,
  "image_url" TEXT,
  "vocab_topic" VARCHAR(120),
  "node_count" INTEGER NOT NULL DEFAULT 0,
  "root" JSONB NOT NULL,
  "order_index" INTEGER NOT NULL DEFAULT 0,
  "status" VARCHAR(12) NOT NULL DEFAULT 'PUBLISHED',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "deleted_at" TIMESTAMPTZ(6),
  CONSTRAINT "mindmaps_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "mindmaps_slug_key" ON "mindmaps"("slug");
CREATE INDEX IF NOT EXISTS "mindmaps_status_order_index_idx" ON "mindmaps"("status", "order_index");
