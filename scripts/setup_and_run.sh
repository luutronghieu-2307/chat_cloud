#!/usr/bin/env bash
# scripts/setup_and_run.sh - Manage Docker project with interactive Terminal Menu
set -e

GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${CYAN}====================================================${NC}"
echo -e "${CYAN}   PERSONAL CLOUD CHAT - DOCKER MANAGEMENT          ${NC}"
echo -e "${CYAN}====================================================${NC}"

if ! command -v docker &> /dev/null || ! docker info &> /dev/null; then
    echo -e "${RED}Docker is not installed or daemon is not running.${NC}"
    exit 1
fi

if [ ! -f .env ] && [ ! -f .env.local ] && [ -f .env.example ]; then
    echo -e "${YELLOW}Copying .env.example -> .env...${NC}"
    cp .env.example .env
fi

echo -e "${GREEN}Starting services with Docker Compose...${NC}"
docker compose up --build -d
echo -e "${GREEN}All services are ready!${NC}"

while true; do
    echo ""
    echo -e "${CYAN}----------------------------------------------------${NC}"
    echo -e "${CYAN}   TERMINAL MANAGEMENT MENU                         ${NC}"
    echo -e "${CYAN}----------------------------------------------------${NC}"
    echo "  1) View all logs realtime (docker compose logs -f)"
    echo "  2) View logs for a specific service"
    echo "  3) Run automated test suite with coverage"
    echo "  4) Restart services"
    echo "  5) Open shell inside container (Exec debug)"
    echo "  6) Rebuild image & restart"
    echo "  7) Safe stop all services (preserve data)"
    echo "  0) Exit menu (keep services running)"
    echo -e "${CYAN}----------------------------------------------------${NC}"
    read -rp "Select action [0-7]: " choice

    case "$choice" in
        1) docker compose logs -f ;;
        2) read -rp "Service name [app]: " sname; sname=${sname:-app}; docker compose logs -f "$sname" ;;
        3) docker compose run --rm app npm run test:coverage ;;
        4) docker compose restart && echo -e "${GREEN}Restarted!${NC}" ;;
        5) read -rp "Service name [app]: " sname; sname=${sname:-app}; docker compose exec "$sname" sh ;;
        6) docker compose up --build -d && echo -e "${GREEN}Rebuilt!${NC}" ;;
        7) docker compose down && echo -e "${GREEN}Stopped safely!${NC}" ;;
        0) echo -e "${GREEN}Goodbye!${NC}" && exit 0 ;;
        *) echo -e "${RED}Invalid selection!${NC}" ;;
    esac
done

