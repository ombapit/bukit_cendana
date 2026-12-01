package models

import (
	"time"

	"github.com/google/uuid"
)

type WargaUpdate struct {
	ID            uuid.UUID  `gorm:"type:uuid;primary_key;default:gen_random_uuid()" json:"id"`
	WargaID       uuid.UUID  `gorm:"type:uuid;not null;column:warga_id" json:"warga_id"`
	TargetBlok    string     `gorm:"type:varchar(50);not null;column:target_blok" json:"target_blok"`
	Nama          string     `gorm:"type:varchar(255);not null" json:"nama"`
	Blok          string     `gorm:"type:varchar(50);not null" json:"blok"`
	NoTelp        string     `gorm:"type:varchar(20);default:''" json:"no_telp"`
	Pemilik       string     `gorm:"type:varchar(255);default:''" json:"pemilik"`
	NoTelpPemilik string     `gorm:"type:varchar(20);default:''" json:"no_telp_pemilik"`
	AlamatEmail   string     `gorm:"type:varchar(255);default:''" json:"alamat_email"`
	Agama         string     `gorm:"type:varchar(50);default:''" json:"agama"`
	Iuran         float64    `gorm:"type:decimal(12,2);default:0" json:"iuran"`
	KondisiRumah  string     `gorm:"type:varchar(50);default:'';column:kondisi_rumah" json:"kondisi_rumah"`
	Notes         string     `gorm:"type:text;default:''" json:"notes"`
	Status        string     `gorm:"type:varchar(20);not null;default:'menunggu'" json:"status"`
	CatatanAdmin  string     `gorm:"type:text;default:'';column:catatan_admin" json:"catatan_admin"`
	ReviewedAt    *time.Time `json:"reviewed_at"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

func (WargaUpdate) TableName() string { return "warga_update" }

type CreateWargaUpdateRequest struct {
	WargaID       uuid.UUID `json:"warga_id" binding:"required"`
	Nama          string    `json:"nama" binding:"required"`
	Blok          string    `json:"blok" binding:"required"`
	NoTelp        string    `json:"no_telp"`
	Pemilik       string    `json:"pemilik"`
	NoTelpPemilik string    `json:"no_telp_pemilik"`
	AlamatEmail   string    `json:"alamat_email"`
	Agama         string    `json:"agama"`
	Iuran         float64   `json:"iuran"`
	KondisiRumah  string    `json:"kondisi_rumah"`
	Notes         string    `json:"notes"`
}

type WargaUpdateActionRequest struct {
	Catatan string `json:"catatan"`
}
