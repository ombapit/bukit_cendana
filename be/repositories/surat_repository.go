package repositories

import (
	"247-golang-api/models"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type SuratRepository struct{ db *gorm.DB }

func NewSuratRepository(db *gorm.DB) *SuratRepository   { return &SuratRepository{db: db} }
func (r *SuratRepository) Create(s *models.Surat) error { return r.db.Create(s).Error }
func (r *SuratRepository) FindAll(page, limit int, status, jenis, search, dateFrom, dateTo string) ([]models.Surat, int64, error) {
	var rows []models.Surat
	var total int64
	q := r.db.Model(&models.Surat{})
	if status != "" {
		q = q.Where("status = ?", status)
	}
	if jenis != "" {
		q = q.Where("jenis_surat = ?", jenis)
	}
	if search != "" {
		q = q.Where("nama_pemohon ILIKE ?", "%"+search+"%")
	}
	if dateFrom != "" {
		q = q.Where("created_at >= ?::date", dateFrom)
	}
	if dateTo != "" {
		q = q.Where("created_at < (?::date + INTERVAL '1 day')", dateTo)
	}
	q.Count(&total)
	err := q.Order("created_at DESC").Offset((page - 1) * limit).Limit(limit).Find(&rows).Error
	return rows, total, err
}
func (r *SuratRepository) FindByID(id uuid.UUID) (*models.Surat, error) {
	var s models.Surat
	err := r.db.First(&s, "id = ?", id).Error
	return &s, err
}
func (r *SuratRepository) Update(s *models.Surat) error { return r.db.Save(s).Error }
func (r *SuratRepository) NextNomor(jenis string, year int) (int, error) {
	var nomor int
	err := r.db.Raw(`INSERT INTO surat_nomor_sequences (jenis_surat, tahun, nomor) VALUES (?, ?, 1)
                ON CONFLICT (jenis_surat, tahun) DO UPDATE SET nomor = surat_nomor_sequences.nomor + 1
                RETURNING nomor`, jenis, year).Scan(&nomor).Error
	return nomor, err
}
