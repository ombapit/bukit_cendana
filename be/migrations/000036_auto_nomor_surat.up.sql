ALTER TABLE surat_menyurat ADD COLUMN IF NOT EXISTS nomor_surat VARCHAR(80) DEFAULT '';
CREATE TABLE IF NOT EXISTS surat_nomor_sequences (
  jenis_surat VARCHAR(30) NOT NULL,
  tahun INTEGER NOT NULL,
  nomor INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (jenis_surat, tahun)
);
