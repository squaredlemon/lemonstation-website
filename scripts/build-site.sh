#!/bin/sh
set -eu

project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
output_root="$project_root/dist"
temporary_root=$(mktemp -d "${TMPDIR:-/tmp}/lemonstation-app.XXXXXX")
app_root="$temporary_root/Lemon-Station"

cleanup() {
    rm -rf "$temporary_root"
}
trap cleanup EXIT HUP INT TERM

git clone --quiet --depth 1 --branch app \
    https://github.com/squaredlemon/Lemon-Station.git "$app_root"

mkdir -p "$output_root/assets" "$output_root/downloads" "$output_root/Arcade" "$output_root/LemonSync" "$output_root/LemonStation" "$output_root/Minecraft" "$output_root/people/lama-reidan" \
    "$output_root/test/assets" "$output_root/test/src/css" "$output_root/test/src/js"

cp "$project_root/index.html" "$output_root/index.html"
cp "$project_root/styles.css" "$output_root/styles.css"
cp "$project_root/script.js" "$output_root/script.js"
cp "$project_root/assets/lemon-station-mark.svg" "$output_root/assets/lemon-station-mark.svg"
cp "$project_root/assets/lemonsync-logo.png" "$output_root/assets/lemonsync-logo.png"
cp "$project_root/assets/squaredlemon-profile.png" "$output_root/assets/squaredlemon-profile.png"
cp "$project_root/assets/squaredlemons-universe-icon.jpg" "$output_root/assets/squaredlemons-universe-icon.jpg"
cp "$project_root/assets/squaredlemons-universe-village.jpg" "$output_root/assets/squaredlemons-universe-village.jpg"
cp "$project_root/assets/squaredlemons-lemon-build.jpg" "$output_root/assets/squaredlemons-lemon-build.jpg"
cp "$project_root/assets/lemon-arcade-mark.svg" "$output_root/assets/lemon-arcade-mark.svg"
cp "$project_root/assets/lemon-dash-mascot.svg" "$output_root/assets/lemon-dash-mascot.svg"
cp "$project_root/LemonSync/index.html" "$output_root/LemonSync/index.html"
cp "$project_root/LemonStation/index.html" "$output_root/LemonStation/index.html"
cp "$project_root/Minecraft/index.html" "$output_root/Minecraft/index.html"
cp "$project_root/Arcade/index.html" "$output_root/Arcade/index.html"
cp "$project_root/Arcade/arcade.css" "$output_root/Arcade/arcade.css"
cp "$project_root/Arcade/arcade.js" "$output_root/Arcade/arcade.js"
mkdir -p "$output_root/people/tamer-zeidan"
cp "$project_root/people/lama-reidan/index.html" "$output_root/people/lama-reidan/index.html"
cp "$project_root/people/tamer-zeidan/index.html" "$output_root/people/tamer-zeidan/index.html"

cp "$app_root/index.html" "$output_root/test/index.html"
cp "$app_root/assets/squaredlemon-profile.png" "$output_root/test/assets/squaredlemon-profile.png"
cp "$app_root/src/css/styles.css" "$output_root/test/src/css/styles.css"
cp "$app_root/src/js/"*.js "$output_root/test/src/js/"
printf 'Prepared Lemon Station website in %s\n' "$output_root"
printf '  showcase: https://lemonstation.app/\n'
printf '  browser:  https://lemonstation.app/LemonStation/\n'
printf '  minecraft: https://lemonstation.app/Minecraft/\n'
printf '  arcade:    https://lemonstation.app/Arcade/\n'
printf '  app:      https://lemonstation.app/test/\n'
printf '  people:   https://lemonstation.app/people/lama-reidan/\n'
