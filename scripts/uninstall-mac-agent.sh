#!/bin/bash
set -eu
for role in hub agent; do
 label="org.devpilot.$role"
 launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
 file="$HOME/Library/LaunchAgents/$label.plist"
 if [ -f "$file" ]; then mv "$file" "$HOME/Library/Application Support/DevPilot/$label.plist.disabled"; fi
done
echo 'Servicios detenidos. Se conservan datos, configuración y llavero para recuperación.'
