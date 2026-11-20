ALTER TABLE surat_menyurat ADD COLUMN IF NOT EXISTS lampiran_list JSONB NOT NULL DEFAULT '[]'::jsonb;
