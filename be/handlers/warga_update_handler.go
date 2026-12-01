package handlers

import (
	"net/http"
	"strconv"

	"247-golang-api/models"
	"247-golang-api/services"
	"247-golang-api/utils"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type WargaUpdateHandler struct{ service *services.WargaUpdateService }

func NewWargaUpdateHandler(service *services.WargaUpdateService) *WargaUpdateHandler {
	return &WargaUpdateHandler{service: service}
}

func (h *WargaUpdateHandler) Create(c *gin.Context) {
	var req models.CreateWargaUpdateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	record, err := h.service.Create(req)
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	utils.CreatedResponse(c, "Pengajuan update warga berhasil dikirim", record)
}

func (h *WargaUpdateHandler) FindAll(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	records, total, err := h.service.FindAll(page, limit, c.DefaultQuery("status", ""), c.DefaultQuery("search", ""))
	if err != nil {
		utils.ErrorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}
	utils.PaginatedResponse(c, "Pengajuan update warga", records, page, limit, total)
}

func (h *WargaUpdateHandler) Approve(c *gin.Context) {
	h.action(c, true)
}

func (h *WargaUpdateHandler) Reject(c *gin.Context) {
	h.action(c, false)
}

func (h *WargaUpdateHandler) action(c *gin.Context, approve bool) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, "ID pengajuan tidak valid")
		return
	}
	var req models.WargaUpdateActionRequest
	_ = c.ShouldBindJSON(&req)
	var record *models.WargaUpdate
	if approve {
		record, err = h.service.Approve(id, req.Catatan)
	} else {
		record, err = h.service.Reject(id, req.Catatan)
	}
	if err != nil {
		utils.ErrorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	message := "Pengajuan update warga ditolak"
	if approve {
		message = "Pengajuan update warga disetujui"
	}
	utils.SuccessResponse(c, message, record)
}
