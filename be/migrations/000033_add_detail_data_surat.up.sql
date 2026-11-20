ALTER TABLE surat_menyurat ADD COLUMN IF NOT EXISTS detail_data JSONB NOT NULL DEFAULT '{}'::jsonb;
