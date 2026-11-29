package repositories

import (
	"time"

	"247-golang-api/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type FinanceRepository struct {
	db *gorm.DB
}

func NewFinanceRepository(db *gorm.DB) *FinanceRepository {
	return &FinanceRepository{db: db}
}

func (r *FinanceRepository) Create(f *models.Finance) error {
	return r.db.Create(f).Error
}

func (r *FinanceRepository) FindByID(id uuid.UUID) (*models.Finance, error) {
	var f models.Finance
	err := r.db.First(&f, "id = ?", id).Error
	return &f, err
}

func (r *FinanceRepository) FindAll(page, limit int, search, dateFrom, dateTo, metodePembayaran, kategori string) ([]models.Finance, int64, error) {
	var results []models.Finance
	var total int64

	countQ := r.db.Table("finance").
		Joins("LEFT JOIN ipls ON ipls.id = finance.referensi_id AND finance.referensi_tipe = ?", "ipl").
		Joins("LEFT JOIN lapak_transaksi ON lapak_transaksi.id = finance.referensi_id AND finance.referensi_tipe = ?", "lapak")
	dataQ := r.db.Table("finance").
		Select("finance.*, COALESCE(ipls.metode_pembayaran, lapak_transaksi.metode_pembayaran, '') AS metode_pembayaran").
		Joins("LEFT JOIN ipls ON ipls.id = finance.referensi_id AND finance.referensi_tipe = ?", "ipl").
		Joins("LEFT JOIN lapak_transaksi ON lapak_transaksi.id = finance.referensi_id AND finance.referensi_tipe = ?", "lapak")

	if search != "" {
		like := "%" + search + "%"
		searchQuery := "finance.nama_transaksi ILIKE ? OR finance.deskripsi ILIKE ? OR finance.kategori ILIKE ? OR ipls.metode_pembayaran ILIKE ? OR lapak_transaksi.metode_pembayaran ILIKE ?"
		countQ = countQ.Where(searchQuery, like, like, like, like, like)
		dataQ = dataQ.Where(searchQuery, like, like, like, like, like)
	}
	if metodePembayaran != "" {
		countQ = countQ.Where("COALESCE(ipls.metode_pembayaran, lapak_transaksi.metode_pembayaran) = ?", metodePembayaran)
		dataQ = dataQ.Where("COALESCE(ipls.metode_pembayaran, lapak_transaksi.metode_pembayaran) = ?", metodePembayaran)
	}
	if kategori != "" {
		countQ = countQ.Where("finance.kategori = ?", kategori)
		dataQ = dataQ.Where("finance.kategori = ?", kategori)
	}
	if dateFrom != "" {
		if t, err := time.Parse("2006-01-02", dateFrom); err == nil {
			countQ = countQ.Where("finance.tanggal >= ?", t)
			dataQ = dataQ.Where("finance.tanggal >= ?", t)
		}
	}
	if dateTo != "" {
		if t, err := time.Parse("2006-01-02", dateTo); err == nil {
			countQ = countQ.Where("finance.tanggal < ?", t.AddDate(0, 0, 1))
			dataQ = dataQ.Where("finance.tanggal < ?", t.AddDate(0, 0, 1))
		}
	}

	countQ.Count(&total)

	offset := (page - 1) * limit
	err := dataQ.Order("finance.tanggal DESC, finance.created_at DESC").Offset(offset).Limit(limit).Scan(&results).Error
	return results, total, err
}

func (r *FinanceRepository) GetSummary(dateFrom, dateTo, metodePembayaran, kategori string) (*models.FinanceSummary, error) {
	var summary models.FinanceSummary

	// Pemasukan & pengeluaran: sesuai filter tanggal
	q := r.db.Model(&models.Finance{})
	if metodePembayaran != "" {
		q = q.Joins("LEFT JOIN ipls ON ipls.id = finance.referensi_id AND finance.referensi_tipe = ?", "ipl").Joins("LEFT JOIN lapak_transaksi ON lapak_transaksi.id = finance.referensi_id AND finance.referensi_tipe = ?", "lapak").Where("COALESCE(ipls.metode_pembayaran, lapak_transaksi.metode_pembayaran) = ?", metodePembayaran)
	}
	if kategori != "" {
		q = q.Where("finance.kategori = ?", kategori)
	}
	if dateFrom != "" {
		if t, err := time.Parse("2006-01-02", dateFrom); err == nil {
			q = q.Where("tanggal >= ?", t)
		}
	}
	if dateTo != "" {
		if t, err := time.Parse("2006-01-02", dateTo); err == nil {
			q = q.Where("tanggal < ?", t.AddDate(0, 0, 1))
		}
	}
	var periodResult struct {
		TotalKredit float64
		TotalDebit  float64
	}
	if err := q.Select("COALESCE(SUM(kredit),0) as total_kredit, COALESCE(SUM(debit),0) as total_debit").
		Scan(&periodResult).Error; err != nil {
		return nil, err
	}
	summary.TotalKredit = periodResult.TotalKredit
	summary.TotalDebit = periodResult.TotalDebit

	// Saldo: akumulatif semua transaksi (tidak difilter)
	var saldoResult struct{ Saldo float64 }
	saldoQ := r.db.Model(&models.Finance{})
	if metodePembayaran != "" {
		saldoQ = saldoQ.Joins("LEFT JOIN ipls ON ipls.id = finance.referensi_id AND finance.referensi_tipe = ?", "ipl").Joins("LEFT JOIN lapak_transaksi ON lapak_transaksi.id = finance.referensi_id AND finance.referensi_tipe = ?", "lapak").Where("COALESCE(ipls.metode_pembayaran, lapak_transaksi.metode_pembayaran) = ?", metodePembayaran)
	}
	if kategori != "" {
		saldoQ = saldoQ.Where("finance.kategori = ?", kategori)
	}
	if err := saldoQ.Select("COALESCE(SUM(kredit)-SUM(debit),0) as saldo").Scan(&saldoResult).Error; err != nil {
		return nil, err
	}
	summary.Saldo = saldoResult.Saldo

	return &summary, nil
}

func (r *FinanceRepository) Update(f *models.Finance) error {
	return r.db.Model(f).Updates(map[string]interface{}{
		"nama_transaksi": f.NamaTransaksi,
		"deskripsi":      f.Deskripsi,
		"kategori":       f.Kategori,
		"debit":          f.Debit,
		"kredit":         f.Kredit,
		"gambar":         f.Gambar,
		"tanggal":        f.Tanggal,
		"updated_at":     time.Now(),
	}).Error
}

func (r *FinanceRepository) Delete(id uuid.UUID) error {
	return r.db.Delete(&models.Finance{}, "id = ?", id).Error
}

func (r *FinanceRepository) DeleteByReferensiID(referensiID uuid.UUID) error {
	return r.db.Delete(&models.Finance{}, "referensi_id = ?", referensiID).Error
}

func (r *FinanceRepository) UpdateKreditByReferensiID(referensiID uuid.UUID, kredit float64) error {
	return r.UpdateKreditByReferensiIDAndType(referensiID, "ipl", kredit)
}

func (r *FinanceRepository) UpdateKreditByReferensiIDAndType(referensiID uuid.UUID, referensiTipe string, kredit float64) error {
	return r.db.Model(&models.Finance{}).
		Where("referensi_id = ? AND referensi_tipe = ?", referensiID, referensiTipe).
		Updates(map[string]interface{}{"kredit": kredit, "updated_at": time.Now()}).Error
}
