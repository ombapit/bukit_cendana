package models

import (
	"time"

	"github.com/google/uuid"
)

type Lapak struct {
	ID            uuid.UUID `gorm:"type:uuid;primary_key;default:gen_random_uuid()" json:"id"`
	Nama          string    `gorm:"type:varchar(255);not null" json:"nama"`
	NoTelp        string    `gorm:"type:varchar(30);default:''" json:"no_telp"`
	Iuran         float64   `gorm:"type:decimal(12,2);default:0" json:"iuran"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
	BayarTerakhir string    `gorm:"column:bayar_terakhir;->;-:migration" json:"bayar_terakhir"`
}

func (Lapak) TableName() string { return "lapak" }

type CreateLapakRequest struct {
	Nama   string  `json:"nama" binding:"required"`
	NoTelp string  `json:"no_telp"`
	Iuran  float64 `json:"iuran"`
}

type UpdateLapakRequest struct {
	Nama   string  `json:"nama"`
	NoTelp string  `json:"no_telp"`
	Iuran  float64 `json:"iuran"`
}
