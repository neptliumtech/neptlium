#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v ffmpeg >/dev/null
command -v ffprobe >/dev/null
root=apps/web/public/marketing/sovereign
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
scenes=(home-architecture capital capital-portfolio treasury digital-infrastructure)
for i in "${!scenes[@]}"; do
  ffmpeg -hide_banner -loglevel error -y -i "$root/${scenes[$i]}-1280.webp" -vf "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,zoompan=z='1.04+0.00045*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=150:s=1280x720:fps=25,setsar=1,format=yuv420p" -frames:v 150 -an -c:v libx264 -preset medium -crf 20 "$tmp/$i.mp4"
done
ffmpeg -hide_banner -loglevel error -y -i "$tmp/0.mp4" -i "$tmp/1.mp4" -i "$tmp/2.mp4" -i "$tmp/3.mp4" -i "$tmp/4.mp4" -filter_complex_threads 1 -filter_complex "[0:v][1:v]xfade=transition=fade:duration=1:offset=5[a];[a][2:v]xfade=transition=fade:duration=1:offset=10[b];[b][3:v]xfade=transition=fade:duration=1:offset=15[c];[c][4:v]xfade=transition=fade:duration=1:offset=20,format=yuv420p[v]" -map '[v]' -an -c:v libx264 -preset slow -crf 25 -maxrate 800k -bufsize 1600k -movflags +faststart "$root/sovereign-film.mp4"
ffprobe -v error -show_entries format=duration,size -of json "$root/sovereign-film.mp4"
