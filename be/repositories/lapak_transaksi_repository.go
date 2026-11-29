package repositories

import (
	"time"

	"247-golang-api/models"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type LapakTransaksiRepository struct{ db *gorm.DB }

func NewLapakTransaksiRepository(db *gorm.DB) *LapakTransaksiRepository {
	return &LapakTransaksiRepository{db: db}
}

func (r *LapakTransaksiRepository) Create(record *models.LapakTransaksi) error {
	return r.db.Create(record).Error
}

func (r *LapakTransaksiRepository) FindByID(id uuid.UUID) (*models.LapakTransaksi, error) {
	var record models.LapakTransaksi
	if err := r.db.Preload("Lapak").First(&record, "id = ?", id).Error; err != nil {
		return nil, err
	}
	return &record, nil
}

func (r *LapakTransaksiRepository) FindAll(page, limit int, search string) ([]models.LapakTransaksiResponse, int64, error) {
	var rows []models.LapakTransaksiResponse
	var total int64
	countQ := r.db.Table("lapak_transaksi").Joins("LEFT JOIN lapak ON lapak.id = lapak_transaksi.lapak_id")
	dataQ := r.db.Table("lapak_transaksi").Select("lapak_transaksi.id, lapak_transaksi.lapak_id, lapak.nama as lapak_nama, lapak_transaksi.tanggal_lapak, lapak_transaksi.nominal, lapak_transaksi.metode_pembayaran, lapak_transaksi.gambar, lapak_transaksi.created_at").Joins("LEFT JOIN lapak ON lapak.id = lapak_transaksi.lapak_id")
	if search != "" {
		like := "%" + search + "%"
		condition := "lapak.nama ILIKE ? OR lapak_transaksi.tanggal_lapak ILIKE ?"
		countQ = countQ.Where(condition, like, like)
		dataQ = dataQ.Where(condition, like, like)
	}
	if err := countQ.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	if err := dataQ.Order("lapak_transaksi.created_at DESC").Offset((page - 1) * limit).Limit(limit).Scan(&rows).Error; err != nil {
		return nil, 0, err
	}
	return rows, total, nil
}

func (r *LapakTransaksiRepository) FindByLapakPeriod(lapakID uuid.UUID, period string) (*models.LapakTransaksi, error) {
	var record models.LapakTransaksi
	err := r.db.Where("lapak_id = ? AND tanggal_lapak = ?", lapakID, period).First(&record).Error
	return &record, err
}

func (r *LapakTransaksiRepository) Update(record *models.LapakTransaksi) error {
	return r.db.Model(record).Updates(map[string]interface{}{"tanggal_lapak": record.TanggalLapak, "nominal": record.Nominal, "metode_pembayaran": record.MetodePembayaran, "gambar": record.Gambar, "created_at": record.CreatedAt, "updated_at": time.Now()}).Error
}

func (r *LapakTransaksiRepository) Delete(id uuid.UUID) error {
	return r.db.Delete(&models.LapakTransaksi{}, "id = ?", id).Error
}
