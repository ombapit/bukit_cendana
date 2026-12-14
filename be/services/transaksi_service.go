package services

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"

	"247-golang-api/models"
	"247-golang-api/repositories"

	"github.com/google/uuid"
)

func monthsInRange(start, end string) ([]string, error) {
	if len(start) != 6 || len(end) != 6 {
		return nil, errors.New("format tanggal tidak valid (YYYYMM)")
	}
	sy, _ := strconv.Atoi(start[:4])
	sm, _ := strconv.Atoi(start[4:])
	ey, _ := strconv.Atoi(end[:4])
	em, _ := strconv.Atoi(end[4:])
	if sy > ey || (sy == ey && sm > em) {
		return nil, errors.New("tanggal_ipl_end harus >= tanggal_ipl")
	}
	count := (ey-sy)*12 + (em - sm) + 1
	if count > 24 {
		return nil, errors.New("rentang maksimal 24 bulan")
	}
	months := make([]string, 0, count)
	y, m := sy, sm
	for {
		months = append(months, fmt.Sprintf("%04d%02d", y, m))
		if y == ey && m == em {
			break
		}
		m++
		if m > 12 {
			m = 1
			y++
		}
	}
	return months, nil
}

func normalizeMetodePembayaran(metode string) (string, error) {
	metode = strings.ToLower(strings.TrimSpace(metode))
	if metode == "" {
		return models.MetodePembayaranLainnya, nil
	}

	switch metode {
	case models.MetodePembayaranCash, models.MetodePembayaranTransfer, models.MetodePembayaranQRIS, models.MetodePembayaranLainnya:
		return metode, nil
	default:
		return "", errors.New("metode_pembayaran harus cash, transfer, qris, atau lainnya")
	}
}

type IPLService struct {
	iplRepo        *repositories.IPLRepository
	financeService *FinanceService
}

func NewIPLService(iplRepo *repositories.IPLRepository, financeService *FinanceService) *IPLService {
	return &IPLService{iplRepo: iplRepo, financeService: financeService}
}

func (s *IPLService) Create(req models.CreateIPLRequest) ([]models.IPLResponse, error) {
	metodePembayaran, err := normalizeMetodePembayaran(req.MetodePembayaran)
	if err != nil {
		return nil, err
	}

	endPeriod := req.TanggalIPLEnd
	if endPeriod == "" {
		endPeriod = req.TanggalIPL
	}

	months, err := monthsInRange(req.TanggalIPL, endPeriod)
	if err != nil {
		return nil, err
	}

	results := make([]models.IPLResponse, 0, len(months))
	for _, month := range months {
		if req.Nominal != nil && *req.Nominal < 0 {
			return nil, errors.New("nominal tidak boleh negatif")
		}
		ipl := &models.IPL{
			WargaID:          req.WargaID,
			TanggalIPL:       month,
			MetodePembayaran: metodePembayaran,
			Gambar:           req.Gambar,
		}
		if !req.CreatedAt.IsZero() {
			ipl.CreatedAt = req.CreatedAt
		}

		if err := s.iplRepo.Create(ipl); err != nil {
			return nil, fmt.Errorf("gagal membuat IPL %s", month)
		}

		created, err := s.iplRepo.FindByID(ipl.ID)
		if err != nil {
			return nil, err
		}
		nominal := created.Nominal
		if req.Nominal != nil {
			nominal = *req.Nominal
		} else if created.Warga != nil {
			nominal = created.Warga.Iuran
		}
		if err := s.iplRepo.UpdateNominal(created.ID, nominal); err != nil {
			return nil, errors.New("failed to set IPL nominal")
		}
		created.Nominal = nominal

		if s.financeService != nil && created.Warga != nil {
			_ = s.financeService.CreateFromIPL(
				created.ID,
				created.Warga.Nama,
				created.Warga.Blok,
				created.TanggalIPL,
				nominal,
				created.CreatedAt,
			)
		}

		results = append(results, created.ToResponse())
	}

	return results, nil
}

func (s *IPLService) FindByID(id uuid.UUID) (*models.IPLResponse, error) {
	ipl, err := s.iplRepo.FindByID(id)
	if err != nil {
		return nil, errors.New("IPL not found")
	}
	resp := ipl.ToResponse()
	return &resp, nil
}

func (s *IPLService) FindReceiptGroup(id uuid.UUID) (*models.IPLReceiptGroup, error) {
	ipl, err := s.iplRepo.FindByID(id)
	if err != nil {
		return nil, errors.New("IPL not found")
	}
	payments, err := s.iplRepo.FindSameDayPayments(ipl)
	if err != nil {
		return nil, err
	}
	return groupIPLReceipt(payments, id), nil
}

func nextIPLPeriod(period string) string {
	if len(period) != 6 {
		return ""
	}
	year, yearErr := strconv.Atoi(period[:4])
	month, monthErr := strconv.Atoi(period[4:])
	if yearErr != nil || monthErr != nil || month < 1 || month > 12 {
		return ""
	}
	month++
	if month > 12 {
		year++
		month = 1
	}
	return fmt.Sprintf("%04d%02d", year, month)
}

// Hanya gabungkan rentang bulan berurutan yang memuat baris yang diklik.
func groupIPLReceipt(payments []models.IPL, id uuid.UUID) *models.IPLReceiptGroup {
	index := -1
	for i := range payments {
		if payments[i].ID == id {
			index = i
			break
		}
	}
	if index < 0 {
		return nil
	}
	start, end := index, index
	for start > 0 && nextIPLPeriod(payments[start-1].TanggalIPL) == payments[start].TanggalIPL {
		start--
	}
	for end+1 < len(payments) && nextIPLPeriod(payments[end].TanggalIPL) == payments[end+1].TanggalIPL {
		end++
	}
	group := &models.IPLReceiptGroup{
		TanggalIPLStart: payments[start].TanggalIPL,
		TanggalIPLEnd:   payments[end].TanggalIPL,
		JumlahBulan:     end - start + 1,
	}
	for _, payment := range payments[start : end+1] {
		group.TotalNominal += payment.Nominal
	}
	return group
}

func (s *IPLService) FindAll(page, limit int, search, blok, periode string) ([]models.IPLResponse, int64, error) {
	return s.iplRepo.FindAll(page, limit, search, blok, periode)
}

func (s *IPLService) Update(id uuid.UUID, req models.UpdateIPLRequest) (*models.IPLResponse, error) {
	ipl, err := s.iplRepo.FindByID(id)
	if err != nil {
		return nil, errors.New("IPL not found")
	}

	if req.TanggalIPL != "" {
		ipl.TanggalIPL = req.TanggalIPL
	}
	if req.Nominal != nil {
		if *req.Nominal < 0 {
			return nil, errors.New("nominal tidak boleh negatif")
		}
		ipl.Nominal = *req.Nominal
	}
	metodePembayaran, err := normalizeMetodePembayaran(req.MetodePembayaran)
	if err != nil {
		return nil, err
	}
	ipl.MetodePembayaran = metodePembayaran
	ipl.Gambar = req.Gambar
	if !req.CreatedAt.IsZero() {
		ipl.CreatedAt = req.CreatedAt
	}

	if err := s.iplRepo.Update(ipl); err != nil {
		return nil, errors.New("failed to update IPL")
	}
	if s.financeService != nil {
		if err := s.financeService.UpdateKreditFromIPL(ipl.ID, ipl.Nominal); err != nil {
			return nil, errors.New("failed to update IPL finance record")
		}
	}

	updated, err := s.iplRepo.FindByID(id)
	if err != nil {
		return nil, err
	}
	resp := updated.ToResponse()
	return &resp, nil
}

func (s *IPLService) Delete(id uuid.UUID) error {
	ipl, err := s.iplRepo.FindByID(id)
	if err != nil {
		return errors.New("IPL not found")
	}

	if err := s.iplRepo.Delete(id); err != nil {
		return err
	}

	// Hapus entri finance terkait (referensi_id = ipl.ID)
	if s.financeService != nil {
		_ = s.financeService.DeleteByReferensiID(id)
	}

	// Hapus file gambar dari disk
	if ipl.Gambar != "" {
		filePath := strings.TrimPrefix(ipl.Gambar, "/")
		_ = os.Remove(filePath)
	}

	return nil
}
