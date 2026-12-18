#!/usr/bin/env bash
# Runs once, when the Codespace is first created.
set -euo pipefail

echo "Installing Claude Code..."
curl -fsSL https://claude.ai/install.sh | bash
grep -q '.local/bin' ~/.bashrc || echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc

echo "Installing Chrome for the Playwright step in Stage 5..."
npx -y playwright@latest install --with-deps chrome

echo "Done. Open a new terminal and type: claude"
