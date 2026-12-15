package models

import (
	"github.com/google/uuid"
	"time"
)

const (
	SuratPengantar       = "pengantar"
	SuratKeterangan      = "keterangan"
	SuratDomisili        = "domisili"
	SuratKematian        = "kematian"
	SuratPindah          = "pindah"
	SuratStatusMenunggu  = "menunggu"
	SuratStatusDisetujui = "disetujui"
	SuratStatusDitolak   = "ditolak"
)

type Surat struct {
	ID           uuid.UUID              `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	JenisSurat   string                 `gorm:"type:varchar(30);not null" json:"jenis_surat"`
	NomorSurat   string                 `gorm:"type:varchar(80)" json:"nomor_surat"`
	NamaPemohon  string                 `gorm:"type:varchar(255);not null" json:"nama_pemohon"`
	NIK          string                 `gorm:"type:varchar(30)" json:"nik"`
	Alamat       string                 `gorm:"type:text" json:"alamat"`
	Keperluan    string                 `gorm:"type:text" json:"keperluan"`
	Tujuan       string                 `gorm:"type:varchar(255)" json:"tujuan"`
	Keterangan   string                 `gorm:"type:text" json:"keterangan"`
	DetailData   map[string]interface{} `gorm:"type:jsonb;serializer:json" json:"detail_data"`
	Lampiran     string                 `gorm:"type:varchar(500)" json:"lampiran"`
	LampiranList []string               `gorm:"type:jsonb;serializer:json" json:"lampiran_list"`
	Status       string                 `gorm:"type:varchar(20);not null;default:'menunggu'" json:"status"`
	CatatanAdmin string                 `gorm:"type:text" json:"catatan_admin"`
	ApprovedAt   *time.Time             `json:"approved_at"`
	CreatedAt    time.Time              `json:"created_at"`
	UpdatedAt    time.Time              `json:"updated_at"`
}

func (Surat) TableName() string { return "surat_menyurat" }

type CreateSuratRequest struct {
	JenisSurat   string                 `json:"jenis_surat" binding:"required"`
	NamaPemohon  string                 `json:"nama_pemohon" binding:"required"`
	NIK          string                 `json:"nik"`
	Alamat       string                 `json:"alamat"`
	Keperluan    string                 `json:"keperluan"`
	Tujuan       string                 `json:"tujuan"`
	Keterangan   string                 `json:"keterangan"`
	DetailData   map[string]interface{} `json:"detail_data"`
	Lampiran     string                 `json:"lampiran"`
	LampiranList []string               `json:"lampiran_list"`
}

type UpdateSuratStatusRequest struct {
	Status       string `json:"status" binding:"required"`
	CatatanAdmin string `json:"catatan_admin"`
}
