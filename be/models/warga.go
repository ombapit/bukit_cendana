package models

import (
	"time"

	"github.com/google/uuid"
)

type Warga struct {
	ID            uuid.UUID `gorm:"type:uuid;primary_key;default:gen_random_uuid()" json:"id"`
	Nama          string    `gorm:"type:varchar(255);not null" json:"nama"`
	Blok          string    `gorm:"type:varchar(50);not null" json:"blok"`
	NoTelp        string    `gorm:"type:varchar(20)" json:"no_telp"`
	Pemilik       string    `gorm:"type:varchar(255);default:''" json:"pemilik"`
	NoTelpPemilik string    `gorm:"type:varchar(20);default:''" json:"no_telp_pemilik"`
	AlamatEmail   string    `gorm:"type:varchar(255);default:''" json:"alamat_email"`
	Agama         string    `gorm:"type:varchar(50);default:''" json:"agama"`
	Iuran         float64   `gorm:"type:decimal(12,2);default:0" json:"iuran"`
	KondisiRumah  string    `gorm:"type:varchar(50);default:''" json:"kondisi_rumah"`
	Notes         string    `gorm:"type:text;default:''" json:"notes"`
	QRCode        string    `gorm:"type:varchar(500);default:''" json:"qr_code"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

func (Warga) TableName() string {
	return "warga"
}

type WargaResponse struct {
	ID            uuid.UUID `json:"id"`
	Nama          string    `json:"nama"`
	Blok          string    `json:"blok"`
	NoTelp        string    `json:"no_telp,omitempty"`
	Pemilik       string    `json:"pemilik,omitempty"`
	NoTelpPemilik string    `json:"no_telp_pemilik,omitempty"`
	AlamatEmail   string    `json:"alamat_email,omitempty"`
	Agama         string    `json:"agama,omitempty"`
	Iuran         float64   `json:"iuran"`
	KondisiRumah  string    `json:"kondisi_rumah,omitempty"`
	Notes         string    `json:"notes,omitempty"`
	QRCode        string    `json:"qr_code,omitempty"`
}

func (w *Warga) ToResponse() WargaResponse {
	return WargaResponse{
		ID:            w.ID,
		Nama:          w.Nama,
		Blok:          w.Blok,
		NoTelp:        w.NoTelp,
		Pemilik:       w.Pemilik,
		NoTelpPemilik: w.NoTelpPemilik,
		Notes:         w.Notes,
		AlamatEmail:   w.AlamatEmail,
		Agama:         w.Agama,
		Iuran:         w.Iuran,
		KondisiRumah:  w.KondisiRumah,
		QRCode:        w.QRCode,
	}
}

type WargaWithLastPayment struct {
	ID           uuid.UUID `json:"id" gorm:"type:uuid;column:id"`
	Nama         string    `json:"nama" gorm:"column:nama"`
	Blok         string    `json:"blok" gorm:"column:blok"`
	Agama        string    `json:"agama" gorm:"column:agama"`
	Iuran        float64   `json:"iuran" gorm:"column:iuran"`
	KondisiRumah string    `json:"kondisi_rumah" gorm:"column:kondisi_rumah"`
	Notes        string    `json:"notes" gorm:"column:notes"`
	QRCode       string    `json:"qr_code" gorm:"column:qr_code"`
	// NoTelp is intentionally omitted from list responses. Fetch /warga/:id only when
	// an authorized admin needs the contact detail for editing.
	NoTelp      string `json:"-" gorm:"column:no_telp"`
	Pemilik     string `json:"pemilik" gorm:"column:pemilik"`
	AlamatEmail string `json:"alamat_email" gorm:"column:alamat_email"`
	LastPayment string `json:"last_payment" gorm:"column:last_payment"`
}

// WargaLookup is the minimal public data returned while searching for a warga.
// Detailed fields are fetched only after a single warga is selected.
type WargaLookup struct {
	ID   uuid.UUID `json:"id"`
	Nama string    `json:"nama"`
	Blok string    `json:"blok"`
}

type CreateWargaRequest struct {
	Nama          string  `json:"nama" binding:"required"`
	Blok          string  `json:"blok" binding:"required"`
	NoTelp        string  `json:"no_telp"`
	Pemilik       string  `json:"pemilik"`
	NoTelpPemilik string  `json:"no_telp_pemilik"`
	AlamatEmail   string  `json:"alamat_email"`
	Agama         string  `json:"agama"`
	Iuran         float64 `json:"iuran"`
	KondisiRumah  string  `json:"kondisi_rumah"`
	Notes         string  `json:"notes"`
}

type UpdateWargaRequest struct {
	Nama          string  `json:"nama"`
	Blok          string  `json:"blok"`
	NoTelp        string  `json:"no_telp"`
	Pemilik       string  `json:"pemilik"`
	NoTelpPemilik string  `json:"no_telp_pemilik"`
	AlamatEmail   string  `json:"alamat_email"`
	Agama         string  `json:"agama"`
	Iuran         float64 `json:"iuran"`
	KondisiRumah  string  `json:"kondisi_rumah"`
	Notes         string  `json:"notes"`
}
