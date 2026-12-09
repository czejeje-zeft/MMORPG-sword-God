package world

import (
	"math"
	"sync"
)

// WeatherKind represents server-synced dynamic weather states.
type WeatherKind string

const (
	WeatherClear       WeatherKind = "CLEAR"
	WeatherOvercast    WeatherKind = "OVERCAST"
	WeatherLightRain   WeatherKind = "LIGHT_RAIN"
	WeatherHeavyStorm  WeatherKind = "HEAVY_STORM"
	WeatherMorningMist WeatherKind = "MORNING_MIST"
)

// Clock manages the 12x game clock (1 in-game day = 2 real hours = 7,200 real seconds)
// and deterministic dynamic weather transitions.
type Clock struct {
	mu               sync.RWMutex
	gameMinutes      float64 // Total elapsed in-game minutes since server genesis (0 = Day 1 06:00)
	weather          WeatherKind
	weatherTicksLeft int
	rngState         uint64
}

// NewClock initializes the world at Day 1, 06:30 AM (dawn, clear sky).
func NewClock() *Clock {
	return &Clock{
		gameMinutes:      6.5 * 60.0, // 06:30 AM
		weather:          WeatherClear,
		weatherTicksLeft: 180, // ~3 in-game hours
		rngState:         0x5EED_C10C_CAFE_BABE,
	}
}

// Advance advances the world clock by `realSeconds` (12 game minutes per real minute).
func (c *Clock) Advance(realSeconds float64) {
	c.mu.Lock()
	defer c.mu.Unlock()

	deltaGameMin := (realSeconds / 60.0) * 12.0
	prevBucket := int(c.gameMinutes)
	c.gameMinutes += deltaGameMin
	newBucket := int(c.gameMinutes)

	if newBucket > prevBucket {
		c.weatherTicksLeft -= (newBucket - prevBucket)
		if c.weatherTicksLeft <= 0 {
			c.rotateWeatherLocked()
		}
	}
}

func (c *Clock) nextRand() uint64 {
	// Fast deterministic xorshift64*
	x := c.rngState
	x ^= x >> 12
	x ^= x << 25
	x ^= x >> 27
	c.rngState = x
	return x * 2685821657736338717
}

func (c *Clock) rotateWeatherLocked() {
	hour := c.hourOfDayLocked()
	roll := c.nextRand() % 100
	switch {
	case hour >= 5.0 && hour <= 8.0 && roll < 35:
		c.weather = WeatherMorningMist
	case roll < 52:
		c.weather = WeatherClear
	case roll < 74:
		c.weather = WeatherOvercast
	case roll < 90:
		c.weather = WeatherLightRain
	default:
		c.weather = WeatherHeavyStorm
	}
	c.weatherTicksLeft = 90 + int(c.nextRand()%150) // 1.5 - 4 in-game hours
}

func (c *Clock) hourOfDayLocked() float64 {
	mod := math.Mod(c.gameMinutes, 1440.0)
	if mod < 0 {
		mod += 1440.0
	}
	return mod / 60.0
}

// Snapshot returns thread-safe clock & weather telemetry for network broadcast.
type ClockSnapshot struct {
	DayNumber        int         `json:"day"`
	HourOfDay        float64     `json:"hour"` // 0.0 .. 24.0
	IsNight          bool        `json:"is_night"`
	Weather          WeatherKind `json:"weather"`
	VisibilityMeters float64     `json:"visibility_m"`
	ColdFactor       float64     `json:"cold_factor"` // 1.0 normal, up to 2.2 in night storm
}

func (c *Clock) Snapshot() ClockSnapshot {
	c.mu.RLock()
	defer c.mu.RUnlock()

	h := c.hourOfDayLocked()
	day := int(c.gameMinutes/1440.0) + 1
	isNight := h < 5.5 || h >= 19.5

	vis := 28.0
	if isNight {
		vis = 14.0
	}
	cold := 1.0
	if isNight {
		cold += 0.45
	}
	switch c.weather {
	case WeatherMorningMist:
		vis *= 0.72
		cold += 0.15
	case WeatherLightRain:
		vis *= 0.85
		cold += 0.35
	case WeatherHeavyStorm:
		vis *= 0.62
		cold += 0.75
	}

	return ClockSnapshot{
		DayNumber:        day,
		HourOfDay:        h,
		IsNight:          isNight,
		Weather:          c.weather,
		VisibilityMeters: vis,
		ColdFactor:       cold,
	}
}

// SetHour sets the current hour of day (used in deterministic tests).
func (c *Clock) SetHour(day int, hour float64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if day < 1 {
		day = 1
	}
	c.gameMinutes = float64(day-1)*1440.0 + hour*60.0
}
