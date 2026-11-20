UPDATE surat_menyurat
SET nomor_surat = regexp_replace(nomor_surat, '^KMT/([0-9]+)/([0-9]+)$', 'KMT/RT. 06/IX/\1/\2')
WHERE jenis_surat = 'kematian'
  AND nomor_surat ~ '^KMT/[0-9]+/[0-9]+$';
