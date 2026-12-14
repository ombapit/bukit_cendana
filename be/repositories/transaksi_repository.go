package repositories

import (
	"time"

	"247-golang-api/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type IPLRepository struct {
	db *gorm.DB
}

func NewIPLRepository(db *gorm.DB) *IPLRepository {
	return &IPLRepository{db: db}
}

func (r *IPLRepository) Create(ipl *models.IPL) error {
	return r.db.Create(ipl).Error
}

func (r *IPLRepository) FindByID(id uuid.UUID) (*models.IPL, error) {
	var ipl models.IPL
	err := r.db.Preload("Warga").First(&ipl, "id = ?", id).Error
	if err != nil {
		return nil, err
	}
	return &ipl, nil
}

func (r *IPLRepository) FindSameDayPayments(ipl *models.IPL) ([]models.IPL, error) {
	var payments []models.IPL
	err := r.db.Where("warga_id = ? AND metode_pembayaran = ? AND DATE(created_at) = DATE(?)",
		ipl.WargaID, ipl.MetodePembayaran, ipl.CreatedAt).
		Order("tanggal_ipl ASC, id ASC").Find(&payments).Error
	return payments, err
}

func (r *IPLRepository) FindAll(page, limit int, search, blok, periode string) ([]models.IPLResponse, int64, error) {
	var results []models.IPLResponse
	var total int64

	countQ := r.db.Table("ipls").Joins("LEFT JOIN warga ON warga.id = ipls.warga_id")
	dataQ := r.db.Table("ipls").
		Select(`ipls.id, ipls.warga_id, warga.nama as warga_nama, warga.blok as warga_blok, ipls.tanggal_ipl, ipls.nominal, ipls.metode_pembayaran, ipls.gambar, ipls.created_at`).
		Joins("LEFT JOIN warga ON warga.id = ipls.warga_id")

	if search != "" {
		like := "%" + search + "%"
		condition := "(warga.nama ILIKE ? OR warga.blok ILIKE ? OR ipls.tanggal_ipl LIKE ?)"
		countQ = countQ.Where(condition, like, like, like)
		dataQ = dataQ.Where(condition, like, like, like)
	}

	if blok != "" {
		// Prefix-match: "A1" cocok dengan "A1" exact dan "A1/12", "A1/13" dst — tapi BUKAN "A10"
		prefix := blok + "/%"
		countQ = countQ.Where("warga.blok = ? OR warga.blok ILIKE ?", blok, prefix)
		dataQ = dataQ.Where("warga.blok = ? OR warga.blok ILIKE ?", blok, prefix)
	}
	if periode != "" {
		countQ = countQ.Where("ipls.tanggal_ipl = ?", periode)
		dataQ = dataQ.Where("ipls.tanggal_ipl = ?", periode)
	}

	countQ.Count(&total)

	offset := (page - 1) * limit
	err := dataQ.Order("ipls.created_at DESC").Offset(offset).Limit(limit).Scan(&results).Error

	return results, total, err
}

func (r *IPLRepository) Update(ipl *models.IPL) error {
	return r.db.Model(ipl).Updates(map[string]interface{}{
		"tanggal_ipl":       ipl.TanggalIPL,
		"nominal":           ipl.Nominal,
		"metode_pembayaran": ipl.MetodePembayaran,
		"gambar":            ipl.Gambar,
		"created_at":        ipl.CreatedAt,
		"updated_at":        time.Now(),
	}).Error
}

func (r *IPLRepository) UpdateNominal(id uuid.UUID, nominal float64) error {
	return r.db.Model(&models.IPL{}).Where("id = ?", id).Updates(map[string]interface{}{
		"nominal":    nominal,
		"updated_at": time.Now(),
	}).Error
}

func (r *IPLRepository) Delete(id uuid.UUID) error {
	return r.db.Delete(&models.IPL{}, "id = ?", id).Error
}
