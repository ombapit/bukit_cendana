package handlers

import (
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"247-golang-api/models"
	"247-golang-api/services"
	"247-golang-api/utils"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type LapakTransaksiHandler struct {
	service *services.LapakTransaksiService
}

func NewLapakTransaksiHandler(service *services.LapakTransaksiService) *LapakTransaksiHandler {
	return &LapakTransaksiHandler{service: service}
}

func saveLapakFile(c *gin.Context) string {
	file, header, err := c.Request.FormFile("gambar")
	if err != nil {
		return ""
	}
	defer file.Close()
	dir := filepath.Join("uploads", "lapak")
	if err := os.MkdirAll(dir, os.ModePerm); err != nil {
		return ""
	}
	path := filepath.Join(dir, uuid.New().String()+strings.ToLower(filepath.Ext(header.Filename)))
	out, err := os.Create(path)
	if err != nil {
		return ""
	}
	defer out.Close()
	if _, err := io.Copy(out, file); err != nil {
		return ""
	}
	return "/" + strings.ReplaceAll(path, string(os.PathSeparator), "/")
}

func (h *LapakTransaksiHandler) FindAll(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	rows, total, err := h.service.FindAll(page, limit, c.Query("search"))
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}
	utils.PaginatedResponse(c, "Lapak transactions retrieved", rows, page, limit, total)
}

func (h *LapakTransaksiHandler) Create(c *gin.Context) {
	lapakID, err := uuid.Parse(c.PostForm("lapak_id"))
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "lapak_id tidak valid")
		return
	}
	nominal, err := parseOptionalNominal(c.PostForm("nominal"))
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	req := models.CreateLapakTransaksiRequest{LapakID: lapakID, TanggalLapak: c.PostForm("tanggal_lapak"), Nominal: nominal, MetodePembayaran: c.PostForm("metode_pembayaran"), Gambar: saveLapakFile(c)}
	if req.TanggalLapak == "" {
		utils.ErrorResponse(c, http.StatusBadRequest, "tanggal_lapak wajib diisi")
		return
	}
	if value := c.PostForm("created_at"); value != "" {
		req.CreatedAt, _ = time.Parse("2006-01-02", value)
	}
	rows, err := h.service.Create(req, c.PostForm("tanggal_lapak_end"))
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	utils.CreatedResponse(c, "Lapak transaction created successfully", rows)
}

func parseOptionalNominal(value string) (*float64, error) {
	if value == "" {
		return nil, nil
	}
	parsed, err := strconv.ParseFloat(value, 64)
	if err != nil || parsed < 0 {
		return nil, errors.New("nominal harus berupa angka positif")
	}
	return &parsed, nil
}

func (h *LapakTransaksiHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "ID transaksi tidak valid")
		return
	}
	existing, err := h.service.FindByID(id)
	if err != nil {
		utils.NotFoundResponse(c, err.Error())
		return
	}
	nominal, err := parseOptionalNominal(c.PostForm("nominal"))
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	gambar := saveLapakFile(c)
	if gambar == "" {
		gambar = existing.Gambar
	}
	req := models.UpdateLapakTransaksiRequest{TanggalLapak: c.PostForm("tanggal_lapak"), Nominal: nominal, MetodePembayaran: c.PostForm("metode_pembayaran"), Gambar: gambar, CreatedAt: existing.CreatedAt}
	if req.TanggalLapak == "" {
		req.TanggalLapak = existing.TanggalLapak
	}
	if value := c.PostForm("created_at"); value != "" {
		req.CreatedAt, _ = time.Parse("2006-01-02", value)
	}
	row, err := h.service.Update(id, req)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	utils.SuccessResponse(c, "Lapak transaction updated successfully", row)
}

func (h *LapakTransaksiHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "ID transaksi tidak valid")
		return
	}
	if err := h.service.Delete(id); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	utils.SuccessResponse(c, "Lapak transaction deleted successfully", nil)
}
