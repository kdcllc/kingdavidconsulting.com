#!/bin/bash

# Start the frontend in development mode

echo "🚀 Starting King David Consulting Website..."
echo ""

# Get the root directory
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Ensure dependencies are installed
echo "📦 Installing dependencies..."
(cd "$ROOT_DIR/app" && npm install)

# Start Vite dev server for the frontend
echo "🌐 Starting Vite dev server on http://localhost:5173..."
(cd "$ROOT_DIR/app" && npm run dev) &
SERVER_PID=$!

echo ""
echo "✅ Website is running!"
echo "   Frontend: http://localhost:5173"
echo ""
echo "Press Ctrl+C to stop..."

# Wait for Ctrl+C
trap "kill $SERVER_PID 2>/dev/null; echo ''; echo '👋 Stopped dev server'; exit" INT
wait
