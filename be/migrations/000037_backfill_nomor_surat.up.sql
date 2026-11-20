WITH numbered AS (
  SELECT id, jenis_surat,
    EXTRACT(YEAR FROM COALESCE(approved_at, created_at))::INTEGER AS tahun,
    ROW_NUMBER() OVER (
      PARTITION BY jenis_surat, EXTRACT(YEAR FROM COALESCE(approved_at, created_at))
      ORDER BY COALESCE(approved_at, created_at), id
    ) AS nomor
  FROM surat_menyurat
  WHERE status = 'disetujui' AND COALESCE(nomor_surat, '') = ''
)
UPDATE surat_menyurat s
SET nomor_surat = CASE n.jenis_surat
  WHEN 'pengantar' THEN LPAD(n.nomor::TEXT, 4, '0') || '/SP/RT. 06/IX/' || n.tahun::TEXT
  WHEN 'domisili' THEN 'DOM/' || LPAD(n.nomor::TEXT, 4, '0') || '/' || n.tahun::TEXT
  WHEN 'kematian' THEN 'KMT/' || LPAD(n.nomor::TEXT, 4, '0') || '/' || n.tahun::TEXT
  WHEN 'pindah' THEN 'PND/' || LPAD(n.nomor::TEXT, 4, '0') || '/' || n.tahun::TEXT
  ELSE n.jenis_surat || '/' || LPAD(n.nomor::TEXT, 4, '0') || '/' || n.tahun::TEXT
END
FROM numbered n
WHERE s.id = n.id;

INSERT INTO surat_nomor_sequences (jenis_surat, tahun, nomor)
SELECT jenis_surat, EXTRACT(YEAR FROM COALESCE(approved_at, created_at))::INTEGER, COUNT(*)::INTEGER
FROM surat_menyurat
WHERE COALESCE(nomor_surat, '') <> ''
GROUP BY jenis_surat, EXTRACT(YEAR FROM COALESCE(approved_at, created_at))
ON CONFLICT (jenis_surat, tahun) DO UPDATE
SET nomor = GREATEST(surat_nomor_sequences.nomor, EXCLUDED.nomor);
