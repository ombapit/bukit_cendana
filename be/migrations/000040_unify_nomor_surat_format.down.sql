UPDATE surat_menyurat
SET nomor_surat = regexp_replace(nomor_surat, '^([0-9]+)/(KMT|DOM|PND)/RT\. 06/IX/([0-9]+)$', '\2/RT. 06/IX/\1/\3')
WHERE nomor_surat ~ '^[0-9]+/(KMT|DOM|PND)/RT\. 06/IX/[0-9]+$';
