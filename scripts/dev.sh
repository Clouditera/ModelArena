#!/usr/bin/env bash
# 同时启动网页版和插件开发服务
set -e

ROOT=$(cd "$(dirname "$0")/.." && pwd)

echo "[ModelArena] 安装依赖..."
cd "$ROOT" && npm install

echo "[ModelArena] 启动网页版..."
npm run dev:web &
WEB_PID=$!

echo "[ModelArena] 启动 Chrome 插件..."
npm run dev:ext &
EXT_PID=$!

echo ""
echo "  网页版:  http://localhost:3000"
echo "  插件:    加载 packages/extension/.output/chrome-mv3 到 Chrome"
echo ""

trap "kill $WEB_PID $EXT_PID 2>/dev/null" EXIT INT TERM
wait
