package routes

import (
	"247-golang-api/config"
	"247-golang-api/handlers"
	"247-golang-api/middleware"
	"247-golang-api/services"

	"github.com/gin-gonic/gin"
	swaggerFiles "github.com/swaggo/files"
	ginSwagger "github.com/swaggo/gin-swagger"
)

func Setup(
	r *gin.Engine,
	cfg *config.Config,
	authHandler *handlers.AuthHandler,
	userHandler *handlers.UserHandler,
	roleHandler *handlers.RoleHandler,
	permHandler *handlers.PermissionHandler,
	menuHandler *handlers.MenuHandler,
	wargaHandler *handlers.WargaHandler,
	wargaUpdateHandler *handlers.WargaUpdateHandler,
	lapakHandler *handlers.LapakHandler,
	lapakTransaksiHandler *handlers.LapakTransaksiHandler,
	anggotaHandler *handlers.AnggotaKeluargaHandler,
	iplHandler *handlers.IPLHandler,
	iplPaymentHandler *handlers.IPLPaymentHandler,
	financeHandler *handlers.FinanceHandler,
	pengumumanHandler *handlers.PengumumanHandler,
	pengumumanKategoriHandler *handlers.PengumumanKategoriHandler,
	qurbanHandler *handlers.QurbanHandler,
	penerimaQurbanHandler *handlers.PenerimaQurbanHandler,
	activityLogHandler *handlers.ActivityLogHandler,
	suratHandler *handlers.SuratHandler,
	authService *services.AuthService,
) {
	// Swagger
	r.GET("/swagger/*any", ginSwagger.WrapHandler(swaggerFiles.Handler))

	// Serve uploaded files
	r.Static("/uploads", "./uploads")

	// Health check
	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok", "service": "247-golang-api"})
	})

	api := r.Group("/api/v1")

	// === Public routes ===
	auth := api.Group("/auth")
	{
		auth.POST("/login", authHandler.Login)
		auth.POST("/refresh", authHandler.RefreshToken)
	}

	// === Public: IPL payment (iPaymu) ===
	api.POST("/ipl-payments", iplPaymentHandler.Initiate)
	api.GET("/ipl-payments/:reference_id/status", iplPaymentHandler.GetStatus)
	api.POST("/webhooks/ipaymu", iplPaymentHandler.Webhook)

	// === Public: Activity log (no auth — fired by public page visits) ===
	api.POST("/activity-logs", activityLogHandler.Create)
	api.POST("/surat", suratHandler.Create)

	// === Public: Anggota Keluarga (read-only) ===
	api.GET("/anggota-keluarga", anggotaHandler.FindAll)

	// === Public: Warga (no auth required) ===
	warga := api.Group("/warga")
	{
		warga.GET("", wargaHandler.FindAll)
		warga.GET("/search", wargaHandler.SearchLookup)
		warga.GET("/:id", wargaHandler.FindByID)
		warga.GET("/:id/anggota", anggotaHandler.FindByWargaID)
	}

	// === Public: Penerima Qurban (read-only, no auth) ===
	api.GET("/penerima-qurban", penerimaQurbanHandler.FindAll)

	// === Public: Finance summary & list (read-only, no auth) ===
	publicFinance := api.Group("/finance")
	{
		publicFinance.GET("", financeHandler.FindAll)
		publicFinance.GET("/summary", financeHandler.GetSummary)
	}

	// === Public: Pengumuman (read-only, no auth) ===
	publicPengumuman := api.Group("/pengumuman")
	{
		publicPengumuman.GET("", pengumumanHandler.FindAll)
		publicPengumuman.GET("/slug/:slug", pengumumanHandler.FindBySlug)
		publicPengumuman.GET("/:id", pengumumanHandler.FindByID)
	}

	// === Protected: Warga CRUD ===
	protectedWarga := api.Group("/warga")
	protectedWarga.Use(middleware.AuthMiddleware(cfg))
	{
		protectedWarga.POST("", middleware.RBACMiddleware(authService, "warga.create"), wargaHandler.Create)
		protectedWarga.PUT("/:id", middleware.RBACMiddleware(authService, "warga.update"), wargaHandler.Update)
		protectedWarga.DELETE("/:id", middleware.RBACMiddleware(authService, "warga.delete"), wargaHandler.Delete)
		protectedWarga.POST("/:id/anggota", middleware.RBACMiddleware(authService, "warga.create"), anggotaHandler.Create)
	}

	// === Warga update submissions ===
	api.POST("/warga-updates", wargaUpdateHandler.Create)
	protectedWargaUpdate := api.Group("/warga-updates")
	protectedWargaUpdate.Use(middleware.AuthMiddleware(cfg))
	{
		protectedWargaUpdate.GET("", middleware.RBACMiddleware(authService, "warga-update.view"), wargaUpdateHandler.FindAll)
		protectedWargaUpdate.POST("/:id/approve", middleware.RBACMiddleware(authService, "warga-update.approve"), wargaUpdateHandler.Approve)
		protectedWargaUpdate.POST("/:id/reject", middleware.RBACMiddleware(authService, "warga-update.approve"), wargaUpdateHandler.Reject)
	}

	// === Protected: Lapak master data ===
	protectedLapak := api.Group("/lapak")
	protectedLapak.Use(middleware.AuthMiddleware(cfg))
	{
		protectedLapak.GET("", middleware.RBACMiddleware(authService, "lapak.view"), lapakHandler.FindAll)
		protectedLapak.GET("/:id", middleware.RBACMiddleware(authService, "lapak.view"), lapakHandler.FindByID)
		protectedLapak.POST("", middleware.RBACMiddleware(authService, "lapak.create"), lapakHandler.Create)
		protectedLapak.PUT("/:id", middleware.RBACMiddleware(authService, "lapak.update"), lapakHandler.Update)
		protectedLapak.DELETE("/:id", middleware.RBACMiddleware(authService, "lapak.delete"), lapakHandler.Delete)
	}

	// === Protected: Lapak transactions ===
	protectedLapakTransaksi := api.Group("/lapak-transaksi")
	protectedLapakTransaksi.Use(middleware.AuthMiddleware(cfg))
	{
		protectedLapakTransaksi.GET("", middleware.RBACMiddleware(authService, "lapak-transaksi.view"), lapakTransaksiHandler.FindAll)
		protectedLapakTransaksi.POST("", middleware.RBACMiddleware(authService, "lapak-transaksi.create"), lapakTransaksiHandler.Create)
		protectedLapakTransaksi.PUT("/:id", middleware.RBACMiddleware(authService, "lapak-transaksi.update"), lapakTransaksiHandler.Update)
		protectedLapakTransaksi.DELETE("/:id", middleware.RBACMiddleware(authService, "lapak-transaksi.delete"), lapakTransaksiHandler.Delete)
	}

	// === Protected: Anggota Keluarga (update/delete) ===
	protectedAnggota := api.Group("/anggota-keluarga")
	protectedAnggota.Use(middleware.AuthMiddleware(cfg))
	{
		protectedAnggota.PUT("/:id", middleware.RBACMiddleware(authService, "warga.update"), anggotaHandler.Update)
		protectedAnggota.DELETE("/:id", middleware.RBACMiddleware(authService, "warga.delete"), anggotaHandler.Delete)
	}

	// === Protected routes ===
	protected := api.Group("")
	protected.Use(middleware.AuthMiddleware(cfg))
	{
		// Auth
		protected.POST("/auth/logout", authHandler.Logout)
		protected.GET("/auth/me", authHandler.Me)

		// Change own password
		protected.PUT("/auth/change-password", userHandler.ChangePassword)

		// My menus (dynamic RBAC filtered)
		protected.GET("/menus/my", menuHandler.GetMyMenus)

		// === IPL ===
		protected.GET("/ipls", middleware.RBACMiddleware(authService, "ipl.view"), iplHandler.FindAll)
		protected.GET("/ipls/:id/receipt", middleware.RBACMiddleware(authService, "ipl.view"), iplHandler.FindReceiptGroup)
		protected.POST("/ipls", middleware.RBACMiddleware(authService, "ipl.create"), iplHandler.Create)
		protected.PUT("/ipls/:id", middleware.RBACMiddleware(authService, "ipl.update"), iplHandler.Update)
		protected.DELETE("/ipls/:id", middleware.RBACMiddleware(authService, "ipl.delete"), iplHandler.Delete)

		// === Finance (write operations; reads are public above) ===
		protected.GET("/finance/:id", middleware.RBACMiddleware(authService, "finance.view"), financeHandler.FindByID)
		protected.POST("/finance", middleware.RBACMiddleware(authService, "finance.create"), financeHandler.Create)
		protected.PUT("/finance/:id", middleware.RBACMiddleware(authService, "finance.update"), financeHandler.Update)
		protected.DELETE("/finance/:id", middleware.RBACMiddleware(authService, "finance.delete"), financeHandler.Delete)

		// === Pengumuman (write operations; reads are public above) ===
		protected.GET("/pengumuman-kategori", middleware.RBACMiddleware(authService, "pengumuman.view"), pengumumanKategoriHandler.FindAll)
		protected.POST("/pengumuman-kategori", middleware.RBACMiddleware(authService, "pengumuman.create"), pengumumanKategoriHandler.Create)
		protected.PUT("/pengumuman-kategori/:id", middleware.RBACMiddleware(authService, "pengumuman.update"), pengumumanKategoriHandler.Update)
		protected.DELETE("/pengumuman-kategori/:id", middleware.RBACMiddleware(authService, "pengumuman.delete"), pengumumanKategoriHandler.Delete)
		protected.POST("/pengumuman", middleware.RBACMiddleware(authService, "pengumuman.create"), pengumumanHandler.Create)
		protected.PUT("/pengumuman/:id", middleware.RBACMiddleware(authService, "pengumuman.update"), pengumumanHandler.Update)
		protected.DELETE("/pengumuman/:id", middleware.RBACMiddleware(authService, "pengumuman.delete"), pengumumanHandler.Delete)

		// === Qurban ===
		protected.GET("/qurban", middleware.RBACMiddleware(authService, "qurban.view"), qurbanHandler.FindAll)
		protected.POST("/qurban", middleware.RBACMiddleware(authService, "qurban.create"), qurbanHandler.Create)
		protected.PUT("/qurban/:id", middleware.RBACMiddleware(authService, "qurban.update"), qurbanHandler.Update)
		protected.DELETE("/qurban/:id", middleware.RBACMiddleware(authService, "qurban.delete"), qurbanHandler.Delete)

		// === Penerima Qurban (CRUD) ===
		protected.POST("/penerima-qurban", middleware.RBACMiddleware(authService, "qurban.create"), penerimaQurbanHandler.Create)
		protected.PUT("/penerima-qurban/:id", middleware.RBACMiddleware(authService, "qurban.update"), penerimaQurbanHandler.Update)
		protected.DELETE("/penerima-qurban/:id", middleware.RBACMiddleware(authService, "qurban.delete"), penerimaQurbanHandler.Delete)

		// === Users (requires user permissions) ===
		users := protected.Group("/users")
		{
			users.GET("", middleware.RBACMiddleware(authService, "user.view"), userHandler.FindAll)
			users.GET("/:id", middleware.RBACMiddleware(authService, "user.view"), userHandler.FindByID)
			users.POST("", middleware.RBACMiddleware(authService, "user.create"), userHandler.Create)
			users.PUT("/:id", middleware.RBACMiddleware(authService, "user.update"), userHandler.Update)
			users.PUT("/:id/password", middleware.RBACMiddleware(authService, "user.update"), userHandler.ResetPassword)
			users.DELETE("/:id", middleware.RBACMiddleware(authService, "user.delete"), userHandler.Delete)
		}

		// === Roles (requires role permissions) ===
		roles := protected.Group("/roles")
		{
			roles.GET("", middleware.RBACMiddleware(authService, "role.view"), roleHandler.FindAll)
			roles.GET("/:id", middleware.RBACMiddleware(authService, "role.view"), roleHandler.FindByID)
			roles.POST("", middleware.RBACMiddleware(authService, "role.create"), roleHandler.Create)
			roles.PUT("/:id", middleware.RBACMiddleware(authService, "role.update"), roleHandler.Update)
			roles.DELETE("/:id", middleware.RBACMiddleware(authService, "role.delete"), roleHandler.Delete)
		}

		// === Permissions (requires permission permissions) ===
		permissions := protected.Group("/permissions")
		{
			permissions.GET("", middleware.RBACMiddleware(authService, "permission.view"), permHandler.FindAll)
			permissions.GET("/:id", middleware.RBACMiddleware(authService, "permission.view"), permHandler.FindByID)
			permissions.POST("", middleware.RBACMiddleware(authService, "permission.create"), permHandler.Create)
			permissions.PUT("/:id", middleware.RBACMiddleware(authService, "permission.update"), permHandler.Update)
			permissions.DELETE("/:id", middleware.RBACMiddleware(authService, "permission.delete"), permHandler.Delete)
		}

		// === Activity Logs (admin view) ===
		protected.GET("/activity-logs", middleware.RBACMiddleware(authService, "activity_log.view"), activityLogHandler.FindAll)
		protected.GET("/surat", middleware.RBACMiddleware(authService, "surat.view"), suratHandler.FindAll)
		protected.PUT("/surat/:id", middleware.RBACMiddleware(authService, "surat.approve"), suratHandler.Update)
		protected.PUT("/surat/:id/status", middleware.RBACMiddleware(authService, "surat.approve"), suratHandler.UpdateStatus)

		// === Menus (requires menu permissions) ===
		menus := protected.Group("/menus")
		{
			menus.GET("", middleware.RBACMiddleware(authService, "menu.view"), menuHandler.FindAll)
			menus.GET("/tree", middleware.RBACMiddleware(authService, "menu.view"), menuHandler.GetMenuTree)
			menus.GET("/:id", middleware.RBACMiddleware(authService, "menu.view"), menuHandler.FindByID)
			menus.POST("", middleware.RBACMiddleware(authService, "menu.create"), menuHandler.Create)
			menus.PUT("/:id", middleware.RBACMiddleware(authService, "menu.update"), menuHandler.Update)
			menus.DELETE("/:id", middleware.RBACMiddleware(authService, "menu.delete"), menuHandler.Delete)
		}
	}
}
