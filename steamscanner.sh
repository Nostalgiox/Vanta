echo "=== Steam executable ==="
which steam

echo "=== Steam directories ==="
for dir in \
    "$HOME/.local/share/Steam" \
    "$HOME/.steam/steam" \
    "$HOME/.var/app/com.valvesoftware.Steam/.local/share/Steam"
do
    if [ -d "$dir" ]; then
        echo "[FOUND] $dir"
    fi
done

echo "=== Steam library configuration ==="
find \
    "$HOME/.local/share/Steam" \
    "$HOME/.steam/steam" \
    "$HOME/.var/app/com.valvesoftware.Steam/.local/share/Steam" \
    -name libraryfolders.vdf 2>/dev/null

echo "=== Installed game manifests ==="
find \
    "$HOME/.local/share/Steam" \
    "$HOME/.steam/steam" \
    "$HOME/.var/app/com.valvesoftware.Steam/.local/share/Steam" \
    -name 'appmanifest_*.acf' 2>/dev/null | head -20
