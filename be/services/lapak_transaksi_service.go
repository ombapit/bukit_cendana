package services

import (
	"errors"
	"fmt"
	"os"
	"strings"

	"247-golang-api/models"
	"247-golang-api/repositories"
	"github.com/google/uuid"
)

type LapakTransaksiService struct {
	repo           *repositories.LapakTransaksiRepository
	lapakRepo      *repositories.LapakRepository
	financeService *FinanceService
}

func NewLapakTransaksiService(repo *repositories.LapakTransaksiRepository, lapakRepo *repositories.LapakRepository, financeService *FinanceService) *LapakTransaksiService {
	return &LapakTransaksiService{repo: repo, lapakRepo: lapakRepo, financeService: financeService}
}

func (s *LapakTransaksiService) Create(req models.CreateLapakTransaksiRequest, endPeriod string) ([]models.LapakTransaksiResponse, error) {
	lapak, err := s.lapakRepo.FindByID(req.LapakID)
	if err != nil {
		return nil, errors.New("lapak tidak ditemukan")
	}
	end := endPeriod
	if end == "" {
		end = req.TanggalLapak
	}
	months, err := monthsInRange(req.TanggalLapak, end)
	if err != nil {
		return nil, err
	}
	metode, err := normalizeMetodePembayaran(req.MetodePembayaran)
	if err != nil {
		return nil, err
	}
	nominal := lapak.Iuran
	if req.Nominal != nil {
		nominal = *req.Nominal
	}
	if nominal < 0 {
		return nil, errors.New("nominal tidak boleh negatif")
	}
	results := make([]models.LapakTransaksiResponse, 0, len(months))
	for _, month := range months {
		if _, err := s.repo.FindByLapakPeriod(req.LapakID, month); err == nil {
			return nil, fmt.Errorf("transaksi lapak periode %s sudah ada", month)
		}
		record := &models.LapakTransaksi{LapakID: req.LapakID, TanggalLapak: month, Nominal: nominal, MetodePembayaran: metode, Gambar: req.Gambar}
		if !req.CreatedAt.IsZero() {
			record.CreatedAt = req.CreatedAt
		}
		if err := s.repo.Create(record); err != nil {
			return nil, fmt.Errorf("gagal membuat transaksi lapak %s", month)
		}
		created, err := s.repo.FindByID(record.ID)
		if err != nil {
			return nil, err
		}
		if s.financeService != nil {
			_ = s.financeService.CreateFromLapak(created.ID, lapak.Nama, created.TanggalLapak, created.Nominal, created.CreatedAt)
		}
		results = append(results, created.ToResponse())
	}
	return results, nil
}

func (s *LapakTransaksiService) FindByID(id uuid.UUID) (*models.LapakTransaksiResponse, error) {
	record, err := s.repo.FindByID(id)
	if err != nil {
		return nil, errors.New("transaksi lapak tidak ditemukan")
	}
	response := record.ToResponse()
	return &response, nil
}
func (s *LapakTransaksiService) FindAll(page, limit int, search string) ([]models.LapakTransaksiResponse, int64, error) {
	return s.repo.FindAll(page, limit, search)
}

func (s *LapakTransaksiService) Update(id uuid.UUID, req models.UpdateLapakTransaksiRequest) (*models.LapakTransaksiResponse, error) {
	record, err := s.repo.FindByID(id)
	if err != nil {
		return nil, errors.New("transaksi lapak tidak ditemukan")
	}
	if req.TanggalLapak != "" {
		record.TanggalLapak = req.TanggalLapak
	}
	if req.Nominal != nil {
		if *req.Nominal < 0 {
			return nil, errors.New("nominal tidak boleh negatif")
		}
		record.Nominal = *req.Nominal
	}
	metode, err := normalizeMetodePembayaran(req.MetodePembayaran)
	if err != nil {
		return nil, err
	}
	record.MetodePembayaran = metode
	record.Gambar = req.Gambar
	if !req.CreatedAt.IsZero() {
		record.CreatedAt = req.CreatedAt
	}
	if err := s.repo.Update(record); err != nil {
		return nil, err
	}
	if s.financeService != nil {
		if err := s.financeService.UpdateKreditFromReferensi(record.ID, "lapak", record.Nominal); err != nil {
			return nil, errors.New("gagal memperbarui finance transaksi lapak")
		}
	}
	updated, err := s.repo.FindByID(id)
	if err != nil {
		return nil, err
	}
	response := updated.ToResponse()
	return &response, nil
}

func (s *LapakTransaksiService) Delete(id uuid.UUID) error {
	record, err := s.repo.FindByID(id)
	if err != nil {
		return errors.New("transaksi lapak tidak ditemukan")
	}
	if err := s.repo.Delete(id); err != nil {
		return err
	}
	if s.financeService != nil {
		_ = s.financeService.DeleteByReferensiID(id)
	}
	if record.Gambar != "" {
		_ = os.Remove(strings.TrimPrefix(record.Gambar, "/"))
	}
	return nil
}
