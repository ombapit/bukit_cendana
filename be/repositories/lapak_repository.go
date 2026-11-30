package repositories

import (
	"247-golang-api/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type LapakRepository struct{ db *gorm.DB }

func NewLapakRepository(db *gorm.DB) *LapakRepository { return &LapakRepository{db: db} }

func (r *LapakRepository) Create(record *models.Lapak) error { return r.db.Create(record).Error }

func (r *LapakRepository) FindByID(id uuid.UUID) (*models.Lapak, error) {
	var record models.Lapak
	if err := r.db.First(&record, "id = ?", id).Error; err != nil {
		return nil, err
	}
	return &record, nil
}

func (r *LapakRepository) FindAll(page, limit int, search string) ([]models.Lapak, int64, error) {
	var records []models.Lapak
	var total int64
	q := r.db.Model(&models.Lapak{})
	if search != "" {
		q = q.Where("nama ILIKE ? OR no_telp ILIKE ?", "%"+search+"%", "%"+search+"%")
	}
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	offset := (page - 1) * limit
	q = q.Select("lapak.*, COALESCE((SELECT MAX(lt.tanggal_lapak) FROM lapak_transaksi lt WHERE lt.lapak_id = lapak.id), '') AS bayar_terakhir")
	if err := q.Order("nama ASC").Offset(offset).Limit(limit).Find(&records).Error; err != nil {
		return nil, 0, err
	}
	return records, total, nil
}

func (r *LapakRepository) Update(record *models.Lapak) error { return r.db.Save(record).Error }

func (r *LapakRepository) Delete(id uuid.UUID) error {
	return r.db.Delete(&models.Lapak{}, "id = ?", id).Error
}
