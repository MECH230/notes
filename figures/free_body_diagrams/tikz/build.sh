#!/bin/bash
# Compiles fbd_figures.tex and writes one SVG (website) and one PDF (PDF book) per figure into ../problems/
set -e
cd "$(dirname "$0")"
tmp=$(mktemp -d)
pdflatex -interaction=nonstopmode -halt-on-error -output-directory "$tmp" fbd_figures.tex > "$tmp/out.txt" || { tail -30 "$tmp/out.txt"; exit 1; }
n=0
for name in $(grep '^%% p' fbd_figures.tex | cut -c4-); do
  n=$((n+1))
  pdftocairo -svg -f $n -l $n "$tmp/fbd_figures.pdf" "../problems/$name.svg"
  pdfseparate -f $n -l $n "$tmp/fbd_figures.pdf" "../problems/$name.pdf"
done
echo "$n figures, pdf at $tmp/fbd_figures.pdf"
