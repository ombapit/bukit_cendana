package repositories

import (
	"time"

	"247-golang-api/models"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type WargaUpdateRepository struct{ db *gorm.DB }

func NewWargaUpdateRepository(db *gorm.DB) *WargaUpdateRepository {
	return &WargaUpdateRepository{db: db}
}

func (r *WargaUpdateRepository) Create(record *models.WargaUpdate) error {
	return r.db.Create(record).Error
}

func (r *WargaUpdateRepository) FindByID(id uuid.UUID) (*models.WargaUpdate, error) {
	var record models.WargaUpdate
	if err := r.db.First(&record, "id = ?", id).Error; err != nil {
		return nil, err
	}
	return &record, nil
}

func (r *WargaUpdateRepository) FindAll(page, limit int, status, search string) ([]models.WargaUpdate, int64, error) {
	var records []models.WargaUpdate
	var total int64
	q := r.db.Model(&models.WargaUpdate{})
	if status != "" {
		q = q.Where("status = ?", status)
	}
	if search != "" {
		q = q.Where("nama ILIKE ? OR target_blok ILIKE ? OR blok ILIKE ?", "%"+search+"%", "%"+search+"%", "%"+search+"%")
	}
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	if err := q.Order("created_at DESC").Offset((page - 1) * limit).Limit(limit).Find(&records).Error; err != nil {
		return nil, 0, err
	}
	return records, total, nil
}

func (r *WargaUpdateRepository) Approve(id uuid.UUID, catatan string) (*models.WargaUpdate, error) {
	var result models.WargaUpdate
	err := r.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.First(&result, "id = ?", id).Error; err != nil {
			return err
		}
		if result.Status != "menunggu" {
			return gorm.ErrInvalidData
		}
		var warga models.Warga
		if err := tx.First(&warga, "id = ? OR blok = ?", result.WargaID, result.TargetBlok).Error; err != nil {
			return err
		}
		warga.Nama, warga.Blok, warga.NoTelp = result.Nama, result.Blok, result.NoTelp
		warga.Pemilik, warga.NoTelpPemilik, warga.AlamatEmail, warga.Agama = result.Pemilik, result.NoTelpPemilik, result.AlamatEmail, result.Agama
		// Iuran is maintained by the IPL/admin workflow, not by resident profile updates.
		warga.KondisiRumah = result.KondisiRumah
		warga.Notes = result.Notes
		if err := tx.Save(&warga).Error; err != nil {
			return err
		}
		now := time.Now()
		return tx.Model(&result).Updates(map[string]interface{}{"status": "disetujui", "catatan_admin": catatan, "reviewed_at": now, "updated_at": now}).Error
	})
	if err != nil {
		return nil, err
	}
	return r.FindByID(id)
}

func (r *WargaUpdateRepository) Reject(id uuid.UUID, catatan string) (*models.WargaUpdate, error) {
	var record models.WargaUpdate
	if err := r.db.First(&record, "id = ?", id).Error; err != nil {
		return nil, err
	}
	if record.Status != "menunggu" {
		return nil, gorm.ErrInvalidData
	}
	now := time.Now()
	if err := r.db.Model(&record).Updates(map[string]interface{}{"status": "ditolak", "catatan_admin": catatan, "reviewed_at": now, "updated_at": now}).Error; err != nil {
		return nil, err
	}
	return r.FindByID(id)
}
