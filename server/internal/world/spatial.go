package world

import (
	"math"
	"sync"
)

// EntityKind identifies entities tracked in the 35x35 Spatial Interest Grid.
type EntityKind uint8

const (
	EntityPlayer  EntityKind = 1
	EntityNPC     EntityKind = 2
	EntityMonster EntityKind = 3
	EntityCorpse  EntityKind = 4
)

// SpatialEntry stores an entity's spatial key and coordinates.
type SpatialEntry struct {
	ID   string
	Kind EntityKind
	X    float64
	Z    float64
	cell int
}

// SpatialGrid partitions the 3,500m x 3,500m world into 35 x 35 = 1,225 cells (100m each)
// for O(1) position updates and ultra-fast 120m radius interest queries.
type SpatialGrid struct {
	mu      sync.RWMutex
	cells   [SpatialGridDim * SpatialGridDim]map[string]*SpatialEntry
	entries map[string]*SpatialEntry
}

// NewSpatialGrid creates an initialized 35x35 spatial hash grid.
func NewSpatialGrid() *SpatialGrid {
	g := &SpatialGrid{
		entries: make(map[string]*SpatialEntry, 512),
	}
	for i := range g.cells {
		g.cells[i] = make(map[string]*SpatialEntry, 4)
	}
	return g
}

func cellCoords(x, z float64) (int, int) {
	cx := int(math.Floor((x + WorldHalfSize) / SpatialCellMeters))
	cz := int(math.Floor((z + WorldHalfSize) / SpatialCellMeters))
	if cx < 0 {
		cx = 0
	} else if cx >= SpatialGridDim {
		cx = SpatialGridDim - 1
	}
	if cz < 0 {
		cz = 0
	} else if cz >= SpatialGridDim {
		cz = SpatialGridDim - 1
	}
	return cx, cz
}

func cellIndex(cx, cz int) int {
	return cz*SpatialGridDim + cx
}

// Upsert inserts or updates an entity's position in O(1) time.
func (g *SpatialGrid) Upsert(id string, kind EntityKind, x, z float64) {
	cx, cz := cellCoords(x, z)
	idx := cellIndex(cx, cz)

	g.mu.Lock()
	defer g.mu.Unlock()

	if existing, ok := g.entries[id]; ok {
		if existing.cell != idx {
			delete(g.cells[existing.cell], id)
			existing.cell = idx
			g.cells[idx][id] = existing
		}
		existing.Kind = kind
		existing.X = x
		existing.Z = z
		return
	}

	e := &SpatialEntry{
		ID:   id,
		Kind: kind,
		X:    x,
		Z:    z,
		cell: idx,
	}
	g.entries[id] = e
	g.cells[idx][id] = e
}

// Remove deletes an entity from the spatial grid.
func (g *SpatialGrid) Remove(id string) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if existing, ok := g.entries[id]; ok {
		delete(g.cells[existing.cell], id)
		delete(g.entries, id)
	}
}

// QueryRadius returns all entities within `radius` meters of (x, z).
// If kindFilter != 0, only entities matching that EntityKind are returned.
func (g *SpatialGrid) QueryRadius(x, z, radius float64, kindFilter EntityKind) []SpatialEntry {
	minCX, minCZ := cellCoords(x-radius, z-radius)
	maxCX, maxCZ := cellCoords(x+radius, z+radius)
	r2 := radius * radius

	g.mu.RLock()
	defer g.mu.RUnlock()

	out := make([]SpatialEntry, 0, 32)
	for cz := minCZ; cz <= maxCZ; cz++ {
		for cx := minCX; cx <= maxCX; cx++ {
			for _, e := range g.cells[cellIndex(cx, cz)] {
				if kindFilter != 0 && e.Kind != kindFilter {
					continue
				}
				dx := e.X - x
				dz := e.Z - z
				if dx*dx+dz*dz <= r2 {
					out = append(out, *e)
				}
			}
		}
	}
	return out
}

// Count returns total tracked entities.
func (g *SpatialGrid) Count() int {
	g.mu.RLock()
	defer g.mu.RUnlock()
	return len(g.entries)
}
