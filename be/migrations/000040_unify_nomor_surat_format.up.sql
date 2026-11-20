UPDATE surat_menyurat
SET nomor_surat = regexp_replace(nomor_surat, '^(KMT|DOM|PND)/RT\. 06/IX/([0-9]+)/([0-9]+)$', '\2/\1/RT. 06/IX/\3')
WHERE nomor_surat ~ '^(KMT|DOM|PND)/RT\. 06/IX/[0-9]+/[0-9]+$';
