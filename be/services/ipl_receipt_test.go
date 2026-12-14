package services

import (
	"testing"

	"247-golang-api/models"
	"github.com/google/uuid"
)

func TestGroupIPLReceipt(t *testing.T) {
	ids := []uuid.UUID{uuid.New(), uuid.New(), uuid.New(), uuid.New()}
	payments := []models.IPL{
		{ID: ids[0], TanggalIPL: "202610", Nominal: 100000},
		{ID: ids[1], TanggalIPL: "202611", Nominal: 110000},
		{ID: ids[2], TanggalIPL: "202612", Nominal: 120000},
		{ID: ids[3], TanggalIPL: "202702", Nominal: 130000},
	}
	group := groupIPLReceipt(payments, ids[1])
	if group == nil || group.TanggalIPLStart != "202610" || group.TanggalIPLEnd != "202612" || group.JumlahBulan != 3 || group.TotalNominal != 330000 {
		t.Fatalf("unexpected receipt group: %+v", group)
	}
	separate := groupIPLReceipt(payments, ids[3])
	if separate == nil || separate.TanggalIPLStart != "202702" || separate.TanggalIPLEnd != "202702" || separate.TotalNominal != 130000 {
		t.Fatalf("unconnected month must remain separate: %+v", separate)
	}
}

func TestNextIPLPeriodYearBoundary(t *testing.T) {
	if got := nextIPLPeriod("202612"); got != "202701" {
		t.Fatalf("got %q, want 202701", got)
	}
}
