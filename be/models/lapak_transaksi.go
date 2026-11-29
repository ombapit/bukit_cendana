package models

import (
	"time"

	"github.com/google/uuid"
)

type LapakTransaksi struct {
	ID               uuid.UUID `gorm:"type:uuid;primary_key;default:gen_random_uuid()" json:"id"`
	LapakID          uuid.UUID `gorm:"type:uuid;not null;column:lapak_id" json:"lapak_id"`
	TanggalLapak     string    `gorm:"type:varchar(6);not null;column:tanggal_lapak" json:"tanggal_lapak"`
	Nominal          float64   `gorm:"type:decimal(15,2);not null;default:0" json:"nominal"`
	MetodePembayaran string    `gorm:"type:varchar(20);not null;default:'lainnya';column:metode_pembayaran" json:"metode_pembayaran"`
	Gambar           string    `gorm:"type:varchar(500);default:''" json:"gambar"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
	Lapak            *Lapak    `gorm:"foreignKey:LapakID" json:"lapak,omitempty"`
}

func (LapakTransaksi) TableName() string { return "lapak_transaksi" }

type LapakTransaksiResponse struct {
	ID               uuid.UUID `json:"id"`
	LapakID          uuid.UUID `json:"lapak_id"`
	LapakNama        string    `json:"lapak_nama"`
	TanggalLapak     string    `json:"tanggal_lapak"`
	Nominal          float64   `json:"nominal"`
	MetodePembayaran string    `json:"metode_pembayaran"`
	Gambar           string    `json:"gambar"`
	CreatedAt        time.Time `json:"created_at"`
}

func (t *LapakTransaksi) ToResponse() LapakTransaksiResponse {
	nama := ""
	if t.Lapak != nil {
		nama = t.Lapak.Nama
	}
	return LapakTransaksiResponse{ID: t.ID, LapakID: t.LapakID, LapakNama: nama, TanggalLapak: t.TanggalLapak, Nominal: t.Nominal, MetodePembayaran: t.MetodePembayaran, Gambar: t.Gambar, CreatedAt: t.CreatedAt}
}

type CreateLapakTransaksiRequest struct {
	LapakID          uuid.UUID `json:"lapak_id"`
	TanggalLapak     string    `json:"tanggal_lapak"`
	Nominal          *float64  `json:"nominal"`
	MetodePembayaran string    `json:"metode_pembayaran"`
	Gambar           string    `json:"gambar"`
	CreatedAt        time.Time `json:"created_at"`
}

type UpdateLapakTransaksiRequest struct {
	TanggalLapak     string    `json:"tanggal_lapak"`
	Nominal          *float64  `json:"nominal"`
	MetodePembayaran string    `json:"metode_pembayaran"`
	Gambar           string    `json:"gambar"`
	CreatedAt        time.Time `json:"created_at"`
}
