package services

import (
	"errors"
	"strings"

	"247-golang-api/models"
	"247-golang-api/repositories"

	"github.com/google/uuid"
)

type LapakService struct{ repo *repositories.LapakRepository }

func NewLapakService(repo *repositories.LapakRepository) *LapakService {
	return &LapakService{repo: repo}
}

func (s *LapakService) Create(req models.CreateLapakRequest) (*models.Lapak, error) {
	if strings.TrimSpace(req.Nama) == "" {
		return nil, errors.New("nama lapak wajib diisi")
	}
	record := &models.Lapak{Nama: strings.TrimSpace(req.Nama), NoTelp: strings.TrimSpace(req.NoTelp), Iuran: req.Iuran}
	if err := s.repo.Create(record); err != nil {
		return nil, err
	}
	return record, nil
}

func (s *LapakService) FindByID(id uuid.UUID) (*models.Lapak, error) { return s.repo.FindByID(id) }

func (s *LapakService) FindAll(page, limit int, search string) ([]models.Lapak, int64, error) {
	return s.repo.FindAll(page, limit, strings.TrimSpace(search))
}

func (s *LapakService) Update(id uuid.UUID, req models.UpdateLapakRequest) (*models.Lapak, error) {
	record, err := s.repo.FindByID(id)
	if err != nil {
		return nil, errors.New("lapak tidak ditemukan")
	}
	if strings.TrimSpace(req.Nama) == "" {
		return nil, errors.New("nama lapak wajib diisi")
	}
	record.Nama = strings.TrimSpace(req.Nama)
	record.NoTelp = strings.TrimSpace(req.NoTelp)
	record.Iuran = req.Iuran
	if err := s.repo.Update(record); err != nil {
		return nil, err
	}
	return record, nil
}

func (s *LapakService) Delete(id uuid.UUID) error {
	if _, err := s.repo.FindByID(id); err != nil {
		return errors.New("lapak tidak ditemukan")
	}
	return s.repo.Delete(id)
}
