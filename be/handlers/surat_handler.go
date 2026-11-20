package handlers

import (
	"247-golang-api/models"
	"247-golang-api/services"
	"247-golang-api/utils"
	"encoding/json"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

type SuratHandler struct{ service *services.SuratService }

func NewSuratHandler(service *services.SuratService) *SuratHandler {
	return &SuratHandler{service: service}
}
func saveSuratFile(c *gin.Context) string {
	file, header, err := c.Request.FormFile("lampiran")
	if err != nil {
		return ""
	}
	defer file.Close()
	dir := filepath.Join("uploads", "surat")
	if err := os.MkdirAll(dir, os.ModePerm); err != nil {
		return ""
	}
	path := filepath.Join(dir, uuid.New().String()+strings.ToLower(filepath.Ext(header.Filename)))
	out, err := os.Create(path)
	if err != nil {
		return ""
	}
	defer out.Close()
	if _, err = io.Copy(out, file); err != nil {
		return ""
	}
	return "/" + strings.ReplaceAll(path, string(os.PathSeparator), "/")
}
func saveSuratFiles(c *gin.Context) []string {
	files := c.Request.MultipartForm
	if files == nil {
		return nil
	}
	list := make([]string, 0, len(files.File["lampiran"]))
	for _, header := range files.File["lampiran"] {
		file, err := header.Open()
		if err != nil {
			continue
		}
		dir := filepath.Join("uploads", "surat")
		if os.MkdirAll(dir, os.ModePerm) != nil {
			file.Close()
			continue
		}
		path := filepath.Join(dir, uuid.New().String()+strings.ToLower(filepath.Ext(header.Filename)))
		out, err := os.Create(path)
		if err == nil {
			_, err = io.Copy(out, file)
			out.Close()
		}
		file.Close()
		if err == nil {
			list = append(list, "/"+strings.ReplaceAll(path, string(os.PathSeparator), "/"))
		}
	}
	return list
}
func (h *SuratHandler) Create(c *gin.Context) {
	var req models.CreateSuratRequest
	if strings.HasPrefix(c.ContentType(), "multipart/") {
		req = models.CreateSuratRequest{JenisSurat: c.PostForm("jenis_surat"), NamaPemohon: c.PostForm("nama_pemohon"), NIK: c.PostForm("nik"), Alamat: c.PostForm("alamat"), Keperluan: c.PostForm("keperluan"), Tujuan: c.PostForm("tujuan"), Keterangan: c.PostForm("keterangan"), Lampiran: saveSuratFile(c), LampiranList: saveSuratFiles(c)}
		if raw := c.PostForm("detail_data"); raw != "" {
			_ = json.Unmarshal([]byte(raw), &req.DetailData)
		}
	} else if err := c.ShouldBindJSON(&req); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	row, err := h.service.Create(req)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	utils.CreatedResponse(c, "Pengajuan surat berhasil dibuat", row)
}
func (h *SuratHandler) FindAll(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	rows, total, err := h.service.FindAll(page, limit, c.Query("status"), c.Query("jenis_surat"), c.Query("search"), c.Query("date_from"), c.Query("date_to"))
	if err != nil {
		utils.ErrorResponse(c, 500, err.Error())
		return
	}
	utils.PaginatedResponse(c, "Surat retrieved", rows, page, limit, total)
}
func (h *SuratHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		utils.ErrorResponse(c, 400, "ID surat tidak valid")
		return
	}
	var req models.CreateSuratRequest
	if strings.HasPrefix(c.ContentType(), "multipart/") {
		req = models.CreateSuratRequest{JenisSurat: c.PostForm("jenis_surat"), NamaPemohon: c.PostForm("nama_pemohon"), NIK: c.PostForm("nik"), Alamat: c.PostForm("alamat"), Keperluan: c.PostForm("keperluan"), Tujuan: c.PostForm("tujuan"), Keterangan: c.PostForm("keterangan"), Lampiran: saveSuratFile(c), LampiranList: saveSuratFiles(c)}
		if raw := c.PostForm("detail_data"); raw != "" { _ = json.Unmarshal([]byte(raw), &req.DetailData) }
	} else if err = c.ShouldBindJSON(&req); err != nil {
		utils.ErrorResponse(c, 400, err.Error())
		return
	}
	row, err := h.service.Update(id, req)
	if err != nil {
		utils.ErrorResponse(c, 400, err.Error())
		return
	}
	utils.SuccessResponse(c, "Surat diperbarui", row)
}
func (h *SuratHandler) UpdateStatus(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		utils.ErrorResponse(c, 400, "ID surat tidak valid")
		return
	}
	var req models.UpdateSuratStatusRequest
	if err = c.ShouldBindJSON(&req); err != nil {
		utils.ErrorResponse(c, 400, err.Error())
		return
	}
	row, err := h.service.UpdateStatus(id, req)
	if err != nil {
		utils.ErrorResponse(c, 400, err.Error())
		return
	}
	utils.SuccessResponse(c, "Status surat diperbarui", row)
}
