package services

import (
	"247-golang-api/models"
	"247-golang-api/repositories"
	"errors"
	"fmt"
	"github.com/google/uuid"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type SuratService struct{ repo *repositories.SuratRepository }

func NewSuratService(repo *repositories.SuratRepository) *SuratService {
	return &SuratService{repo: repo}
}
func validJenis(v string) bool {
	return v == models.SuratPengantar || v == models.SuratKeterangan || v == models.SuratDomisili || v == models.SuratKematian || v == models.SuratPindah
}
func nomorPrefix(jenis string) string {
	return map[string]string{models.SuratPengantar: "PGR", models.SuratKeterangan: "SK", models.SuratDomisili: "DOM", models.SuratKematian: "KMT", models.SuratPindah: "PND"}[jenis]
}
func formatNomorSurat(jenis, existing string) string {
	if unified := regexp.MustCompile(`^([0-9]+)/([A-Z]+)/RT\. 06/IX/([0-9]+)$`).FindStringSubmatch(existing); len(unified) == 4 {
		return fmt.Sprintf("%04s/%s/RT. 06/IX/%s", unified[1], unified[2], unified[3])
	}
	pattern := regexp.MustCompile(`(?:PGR|SK|KMT|DOM|PND)?/?(?:RT\. 06/IX/)?([0-9]{1,})/(?:SP/RT\. 06/IX/)?([0-9]{4})$`)
	match := pattern.FindStringSubmatch(existing)
	if len(match) != 3 {
		return ""
	}
	sequence, err := strconv.Atoi(match[1])
	if err != nil {
		return ""
	}
	sequenceText := fmt.Sprintf("%04d", sequence)
	var prefix string
	switch jenis {
	case models.SuratPengantar:
		return fmt.Sprintf("%s/SP/RT. 06/IX/%s", sequenceText, match[2])
	case models.SuratKematian:
		prefix = "KMT"
	case models.SuratKeterangan:
		prefix = "SK"
	case models.SuratDomisili:
		prefix = "DOM"
	case models.SuratPindah:
		prefix = "PND"
	default:
		return ""
	}
	return fmt.Sprintf("%s/%s/RT. 06/IX/%s", sequenceText, prefix, match[2])
}
func validateDomisiliDetails(jenis string, details map[string]interface{}) error {
	if jenis != models.SuratDomisili && jenis != models.SuratPengantar && jenis != models.SuratKeterangan || details == nil {
		return nil
	}
	allowed := map[string]map[string]bool{
		"jenis_kelamin":     {"Laki-laki": true, "Perempuan": true},
		"status_perkawinan": {"Belum kawin": true, "Kawin": true, "Cerai hidup": true, "Cerai mati": true},
	}
	for key, values := range allowed {
		if raw, ok := details[key]; ok {
			value, isString := raw.(string)
			if !isString || (strings.TrimSpace(value) != "" && !values[value]) {
				return errors.New(key + " tidak valid")
			}
		}
	}
	return nil
}
func validateKeterangan(req models.CreateSuratRequest) error {
	if req.JenisSurat != models.SuratKeterangan {
		return nil
	}
	if strings.TrimSpace(req.NIK) == "" || strings.TrimSpace(req.Alamat) == "" || strings.TrimSpace(req.Keperluan) == "" {
		return errors.New("NIK, alamat, dan keperluan wajib diisi untuk surat keterangan")
	}
	for _, key := range []string{"tempat_lahir", "tanggal_lahir", "jenis_kelamin", "agama", "kewarganegaraan", "pekerjaan", "hal_yang_diterangkan"} {
		value, ok := req.DetailData[key].(string)
		if !ok || strings.TrimSpace(value) == "" {
			return errors.New(key + " wajib diisi untuk surat keterangan")
		}
	}
	return nil
}
func (s *SuratService) Create(req models.CreateSuratRequest) (*models.Surat, error) {
	req.JenisSurat = strings.ToLower(strings.TrimSpace(req.JenisSurat))
	if !validJenis(req.JenisSurat) {
		return nil, errors.New("jenis surat tidak valid")
	}
	if err := validateDomisiliDetails(req.JenisSurat, req.DetailData); err != nil {
		return nil, err
	}
	if err := validateKeterangan(req); err != nil {
		return nil, err
	}
	delete(req.DetailData, "nomor_surat")
	delete(req.DetailData, "nama_ketua_rt")
	delete(req.DetailData, "nama_ketua_rw")
	delete(req.DetailData, "nama_kepala_desa")
	delete(req.DetailData, "nomor_pengesahan_desa")
	row := &models.Surat{JenisSurat: req.JenisSurat, NamaPemohon: strings.TrimSpace(req.NamaPemohon), NIK: req.NIK, Alamat: req.Alamat, Keperluan: req.Keperluan, Tujuan: req.Tujuan, Keterangan: req.Keterangan, DetailData: req.DetailData, Lampiran: req.Lampiran, LampiranList: req.LampiranList, Status: models.SuratStatusMenunggu}
	if row.NamaPemohon == "" {
		return nil, errors.New("nama pemohon wajib diisi")
	}
	return row, s.repo.Create(row)
}
func (s *SuratService) FindAll(page, limit int, status, jenis, search, dateFrom, dateTo string) ([]models.Surat, int64, error) {
	return s.repo.FindAll(page, limit, status, jenis, search, dateFrom, dateTo)
}
func (s *SuratService) Update(id uuid.UUID, req models.CreateSuratRequest) (*models.Surat, error) {
	row, err := s.repo.FindByID(id)
	if err != nil {
		return nil, err
	}
	if req.JenisSurat != "" {
		req.JenisSurat = strings.ToLower(strings.TrimSpace(req.JenisSurat))
		if !validJenis(req.JenisSurat) {
			return nil, errors.New("jenis surat tidak valid")
		}
		row.JenisSurat = req.JenisSurat
	}
	if req.NamaPemohon != "" {
		row.NamaPemohon = strings.TrimSpace(req.NamaPemohon)
	}
	row.NIK = req.NIK
	row.Alamat = req.Alamat
	row.Keperluan = req.Keperluan
	row.Tujuan = req.Tujuan
	row.Keterangan = req.Keterangan
	if req.DetailData != nil {
		if err := validateDomisiliDetails(row.JenisSurat, req.DetailData); err != nil {
			return nil, err
		}
		delete(req.DetailData, "nomor_surat")
		delete(req.DetailData, "nama_ketua_rt")
		delete(req.DetailData, "nama_ketua_rw")
		delete(req.DetailData, "nama_kepala_desa")
		delete(req.DetailData, "nomor_pengesahan_desa")
		row.DetailData = req.DetailData
	}
	if err := validateKeterangan(models.CreateSuratRequest{JenisSurat: row.JenisSurat, NIK: row.NIK, Alamat: row.Alamat, Keperluan: row.Keperluan, DetailData: row.DetailData}); err != nil {
		return nil, err
	}
	if req.Lampiran != "" {
		row.Lampiran = req.Lampiran
	}
	if req.LampiranList != nil {
		row.LampiranList = req.LampiranList
	}
	return row, s.repo.Update(row)
}
func (s *SuratService) UpdateStatus(id uuid.UUID, req models.UpdateSuratStatusRequest) (*models.Surat, error) {
	if req.Status != models.SuratStatusDisetujui && req.Status != models.SuratStatusDitolak && req.Status != models.SuratStatusMenunggu {
		return nil, errors.New("status tidak valid")
	}
	row, err := s.repo.FindByID(id)
	if err != nil {
		return nil, err
	}
	row.Status = req.Status
	row.CatatanAdmin = req.CatatanAdmin
	if req.Status == models.SuratStatusDisetujui {
		if err := validateKeterangan(models.CreateSuratRequest{JenisSurat: row.JenisSurat, NIK: row.NIK, Alamat: row.Alamat, Keperluan: row.Keperluan, DetailData: row.DetailData}); err != nil {
			return nil, err
		}
		now := time.Now()
		row.ApprovedAt = &now
		if normalized := formatNomorSurat(row.JenisSurat, row.NomorSurat); normalized != "" {
			row.NomorSurat = normalized
		} else {
			sequence, err := s.repo.NextNomor(row.JenisSurat, now.Year())
			if err != nil {
				return nil, err
			}
			if row.JenisSurat == models.SuratPengantar {
				row.NomorSurat = fmt.Sprintf("%04d/SP/RT. 06/IX/%d", sequence, now.Year())
			} else if row.JenisSurat == models.SuratKematian {
				row.NomorSurat = fmt.Sprintf("%04d/KMT/RT. 06/IX/%d", sequence, now.Year())
			} else if row.JenisSurat == models.SuratDomisili {
				row.NomorSurat = fmt.Sprintf("%04d/DOM/RT. 06/IX/%d", sequence, now.Year())
			} else if row.JenisSurat == models.SuratPindah {
				row.NomorSurat = fmt.Sprintf("%04d/PND/RT. 06/IX/%d", sequence, now.Year())
			} else if row.JenisSurat == models.SuratKeterangan {
				row.NomorSurat = fmt.Sprintf("%04d/SK/RT. 06/IX/%d", sequence, now.Year())
			} else {
				row.NomorSurat = fmt.Sprintf("%s/%04d/%d", nomorPrefix(row.JenisSurat), sequence, now.Year())
			}
		}
	} else {
		row.ApprovedAt = nil
	}
	return row, s.repo.Update(row)
}
