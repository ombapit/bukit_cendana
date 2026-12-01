package main

import (
	"fmt"
	"log"

	"247-golang-api/config"
	"247-golang-api/database"
	_ "247-golang-api/docs"
	"247-golang-api/handlers"
	"247-golang-api/models"
	"247-golang-api/repositories"
	"247-golang-api/routes"
	"247-golang-api/services"

	"github.com/gin-gonic/gin"
)

// @title           247 Golang API
// @version         1.0
// @description     REST API dengan autentikasi lengkap, Dynamic RBAC, dan sistem menu hierarki.

// @host            localhost:8080
// @BasePath        /api/v1

// @securityDefinitions.apikey BearerAuth
// @in header
// @name Authorization
// @description Masukkan token dengan format: Bearer {access_token}

func main() {
	// Load config
	cfg := config.Load()

	// Connect databases
	db := database.ConnectPostgres(cfg.DB)
	rdb := database.ConnectRedis(cfg.Redis)

	// Auto migrate (buat/update struktur tabel)
	if err := db.AutoMigrate(
		&models.User{},
		&models.Role{},
		&models.Permission{},
		&models.Menu{},
		&models.Warga{},
		&models.WargaUpdate{},
		&models.Lapak{},
		&models.LapakTransaksi{},
		&models.IPL{},
		&models.Finance{},
		&models.Pengumuman{},
		&models.PengumumanKategori{},
		&models.ActivityLog{},
		&models.Surat{},
		&models.IPLPaymentReq{},
		&models.PenerimaQurban{},
		&models.AnggotaKeluarga{},
	); err != nil {
		log.Fatalf("Failed to migrate database: %v", err)
	}
	log.Println("Database schema migrated successfully")

	// Jalankan file SQL migrasi (seed data, dll)
	if err := database.RunMigrations(db, "migrations"); err != nil {
		log.Fatalf("Failed to run SQL migrations: %v", err)
	}

	// Initialize repositories
	userRepo := repositories.NewUserRepository(db)
	roleRepo := repositories.NewRoleRepository(db)
	permRepo := repositories.NewPermissionRepository(db)
	menuRepo := repositories.NewMenuRepository(db)
	wargaRepo := repositories.NewWargaRepository(db)
	wargaUpdateRepo := repositories.NewWargaUpdateRepository(db)
	lapakRepo := repositories.NewLapakRepository(db)
	lapakTransaksiRepo := repositories.NewLapakTransaksiRepository(db)
	iplRepo := repositories.NewIPLRepository(db)
	iplPaymentRepo := repositories.NewIPLPaymentRepository(db)
	financeRepo := repositories.NewFinanceRepository(db)
	pengumumanRepo := repositories.NewPengumumanRepository(db)
	pengumumanKategoriRepo := repositories.NewPengumumanKategoriRepository(db)
	qurbanRepo := repositories.NewQurbanRepository(db)
	penerimaQurbanRepo := repositories.NewPenerimaQurbanRepository(db)
	anggotaKeluargaRepo := repositories.NewAnggotaKeluargaRepository(db)
	activityLogRepo := repositories.NewActivityLogRepository(db)
	suratRepo := repositories.NewSuratRepository(db)

	// Initialize services
	authService := services.NewAuthService(userRepo, rdb, cfg)
	userService := services.NewUserService(userRepo)
	roleService := services.NewRoleService(roleRepo)
	permService := services.NewPermissionService(permRepo)
	menuService := services.NewMenuService(menuRepo)
	wargaService := services.NewWargaService(wargaRepo)
	wargaUpdateService := services.NewWargaUpdateService(wargaUpdateRepo, wargaRepo)
	lapakService := services.NewLapakService(lapakRepo)
	financeService := services.NewFinanceService(financeRepo)
	lapakTransaksiService := services.NewLapakTransaksiService(lapakTransaksiRepo, lapakRepo, financeService)
	iplService := services.NewIPLService(iplRepo, financeService)
	ipaymuService := services.NewIPaymuService(cfg.IPaymu)
	iplPaymentService := services.NewIPLPaymentService(iplPaymentRepo, wargaRepo, ipaymuService, iplService)
	pengumumanService := services.NewPengumumanService(pengumumanRepo)
	pengumumanKategoriService := services.NewPengumumanKategoriService(pengumumanKategoriRepo)
	qurbanService := services.NewQurbanService(qurbanRepo)
	penerimaQurbanService := services.NewPenerimaQurbanService(penerimaQurbanRepo)
	anggotaKeluargaService := services.NewAnggotaKeluargaService(anggotaKeluargaRepo)
	activityLogService := services.NewActivityLogService(activityLogRepo)
	suratService := services.NewSuratService(suratRepo)

	// Generate QR codes for existing warga that don't have one yet
	wargaService.SeedQRCodes()

	// Initialize handlers
	authHandler := handlers.NewAuthHandler(authService)
	userHandler := handlers.NewUserHandler(userService)
	roleHandler := handlers.NewRoleHandler(roleService)
	permHandler := handlers.NewPermissionHandler(permService)
	menuHandler := handlers.NewMenuHandler(menuService, authService)
	wargaHandler := handlers.NewWargaHandler(wargaService)
	wargaUpdateHandler := handlers.NewWargaUpdateHandler(wargaUpdateService)
	lapakHandler := handlers.NewLapakHandler(lapakService)
	lapakTransaksiHandler := handlers.NewLapakTransaksiHandler(lapakTransaksiService)
	anggotaKeluargaHandler := handlers.NewAnggotaKeluargaHandler(anggotaKeluargaService)
	iplHandler := handlers.NewIPLHandler(iplService)
	iplPaymentHandler := handlers.NewIPLPaymentHandler(iplPaymentService)
	financeHandler := handlers.NewFinanceHandler(financeService)
	pengumumanHandler := handlers.NewPengumumanHandler(pengumumanService)
	pengumumanKategoriHandler := handlers.NewPengumumanKategoriHandler(pengumumanKategoriService)
	qurbanHandler := handlers.NewQurbanHandler(qurbanService)
	penerimaQurbanHandler := handlers.NewPenerimaQurbanHandler(penerimaQurbanService)
	activityLogHandler := handlers.NewActivityLogHandler(activityLogService)
	suratHandler := handlers.NewSuratHandler(suratService)

	// Setup Gin
	if cfg.AppEnv == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.Default()

	// CORS middleware
	r.Use(func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Origin, Content-Type, Accept, Authorization")
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	})

	// Setup routes
	routes.Setup(r, cfg, authHandler, userHandler, roleHandler, permHandler, menuHandler, wargaHandler, wargaUpdateHandler, lapakHandler, lapakTransaksiHandler, anggotaKeluargaHandler, iplHandler, iplPaymentHandler, financeHandler, pengumumanHandler, pengumumanKategoriHandler, qurbanHandler, penerimaQurbanHandler, activityLogHandler, suratHandler, authService)

	// Start server
	addr := fmt.Sprintf(":%s", cfg.AppPort)
	log.Printf("Server starting on %s", addr)
	if err := r.Run(addr); err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}
