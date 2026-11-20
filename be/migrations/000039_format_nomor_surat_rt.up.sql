UPDATE surat_menyurat
SET nomor_surat = regexp_replace(nomor_surat, '^(DOM|PND)/([0-9]+)/([0-9]+)$', '\1/RT. 06/IX/\2/\3')
WHERE jenis_surat IN ('domisili', 'pindah')
  AND nomor_surat ~ '^(DOM|PND)/[0-9]+/[0-9]+$';
