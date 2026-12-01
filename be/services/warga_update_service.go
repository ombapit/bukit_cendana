package services

import (
	"fmt"

	"247-golang-api/models"
	"247-golang-api/repositories"
	"github.com/google/uuid"
)

type WargaUpdateService struct {
	repo      *repositories.WargaUpdateRepository
	wargaRepo *repositories.WargaRepository
}

func NewWargaUpdateService(repo *repositories.WargaUpdateRepository, wargaRepo *repositories.WargaRepository) *WargaUpdateService {
	return &WargaUpdateService{repo: repo, wargaRepo: wargaRepo}
}

func (s *WargaUpdateService) Create(req models.CreateWargaUpdateRequest) (*models.WargaUpdate, error) {
	warga, err := s.wargaRepo.FindByID(req.WargaID)
	if err != nil {
		return nil, fmt.Errorf("data warga tidak ditemukan")
	}
	record := &models.WargaUpdate{WargaID: warga.ID, TargetBlok: warga.Blok, Nama: req.Nama, Blok: req.Blok, NoTelp: req.NoTelp, Pemilik: req.Pemilik, NoTelpPemilik: req.NoTelpPemilik, AlamatEmail: req.AlamatEmail, Agama: req.Agama, Iuran: warga.Iuran, KondisiRumah: req.KondisiRumah, Notes: req.Notes, Status: "menunggu"}
	if err := s.repo.Create(record); err != nil {
		return nil, err
	}
	return record, nil
}

func (s *WargaUpdateService) FindAll(page, limit int, status, search string) ([]models.WargaUpdate, int64, error) {
	return s.repo.FindAll(page, limit, status, search)
}

func (s *WargaUpdateService) Approve(id uuid.UUID, catatan string) (*models.WargaUpdate, error) {
	return s.repo.Approve(id, catatan)
}

func (s *WargaUpdateService) Reject(id uuid.UUID, catatan string) (*models.WargaUpdate, error) {
	return s.repo.Reject(id, catatan)
}
