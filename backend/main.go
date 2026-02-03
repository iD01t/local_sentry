package main

import (
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"net"
	"net/http"
	"sync"
	"time"
)

// --- Domain ---

type ServiceStatus struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Port      int       `json:"port"`
	Status    string    `json:"status"` // "ONLINE", "OFFLINE", "ERROR"
	LatencyMs int       `json:"latency_ms"`
	LastCheck time.Time `json:"last_check"`
}

type SystemStats struct {
	CPUUsage    float64 `json:"cpu_usage"`
	RamUsage    float64 `json:"ram_usage"`
	DockerCount int     `json:"docker_count"`
}

// --- Scanner ---

func scanPorts(start, end int) []int {
	var openPorts []int
	var wg sync.WaitGroup
	var mu sync.Mutex

	check := func(p int) {
		defer wg.Done()
		timeout := 500 * time.Millisecond
		conn, err := net.DialTimeout("tcp", fmt.Sprintf("localhost:%d", p), timeout)
		if err == nil {
			conn.Close()
			mu.Lock()
			openPorts = append(openPorts, p)
			mu.Unlock()
		}
	}

	for i := start; i <= end; i++ {
		wg.Add(1)
		go check(i)
	}
	wg.Wait()
	return openPorts
}

// --- Hub ---

type Hub struct {
	clients map[chan []byte]bool
	broadcast chan []byte
	register chan chan []byte
	unregister chan chan []byte
	mu sync.Mutex
}

func newHub() *Hub {
	return &Hub{
		clients:    make(map[chan []byte]bool),
		broadcast:  make(chan []byte),
		register:   make(chan chan []byte),
		unregister: make(chan chan []byte),
	}
}

func (h *Hub) run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = true
			h.mu.Unlock()
		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client)
			}
			h.mu.Unlock()
		case message := <-h.broadcast:
			h.mu.Lock()
			for client := range h.clients {
				select {
				case client <- message:
				default:
					close(client)
					delete(h.clients, client)
				}
			}
			h.mu.Unlock()
		}
	}
}

// --- Handlers ---

func sseHandler(hub *Hub) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Connection", "keep-alive")
		w.Header().Set("Access-Control-Allow-Origin", "*")

		messageChan := make(chan []byte)
		hub.register <- messageChan

		notify := r.Context().Done()

		go func() {
			<-notify
			hub.unregister <- messageChan
		}()

		for {
			msg, ok := <-messageChan
			if !ok {
				break
			}
			fmt.Fprintf(w, "data: %s\n\n", msg)
			w.(http.Flusher).Flush()
		}
	}
}

func main() {
	hub := newHub()
	go hub.run()

	// Simulation loop
	go func() {
		services := []ServiceStatus{
			{ID: "srv-1", Name: "Auth Service", Port: 8081, Status: "ONLINE"},
			{ID: "srv-2", Name: "Payment Gateway", Port: 9000, Status: "ONLINE"},
			{ID: "srv-3", Name: "Redis Cache", Port: 6379, Status: "ONLINE"},
		}


		// Health Check DSL Engine (Hired Tier)
		evaluateHealthRule := func(service ServiceStatus, rule string) bool {
			// Simple DSL: "IF value condition target"
			// e.g. "IF latency > 100"
			if rule == "IF latency > 100" && service.LatencyMs > 100 {
				return true
			}
			return false
		}

		for {
			// Simulate Fluctuation
			for i := range services {
				services[i].LatencyMs = rand.Intn(150) + 10
				
				// Apply DSL Rules
				if evaluateHealthRule(services[i], "IF latency > 100") {
					// In a real app, this would trigger an alert
					fmt.Printf("[DSL ALERT] Service %s has high latency: %dms\n", services[i].Name, services[i].LatencyMs)
				}

				if rand.Float32() < 0.05 {
					services[i].Status = "ERROR"
				} else {
					services[i].Status = "ONLINE"
				}
				services[i].LastCheck = time.Now()
			}


			stats := SystemStats{
				CPUUsage: 20 + rand.Float64()*30,
				RamUsage: 45 + rand.Float64()*10,
				DockerCount: 5,
			}

			payload := map[string]interface{}{
				"services": services,
				"system": stats,
				"timestamp": time.Now(),
			}

			bytes, _ := json.Marshal(payload)
			hub.broadcast <- bytes

			time.Sleep(1 * time.Second)
		}
	}()

	fmt.Println("Local Sentry Monitor running on :9090")
	http.HandleFunc("/events", sseHandler(hub))
	log.Fatal(http.ListenAndServe(":9090", nil))
}
