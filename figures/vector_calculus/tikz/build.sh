#!/bin/bash
# Compiles vector_figures.tex and writes one SVG (website) and one PDF (PDF book) per figure into the parent folder
set -e
cd "$(dirname "$0")"
tmp=$(mktemp -d)
pdflatex -interaction=nonstopmode -halt-on-error -output-directory "$tmp" vector_figures.tex > "$tmp/out.txt" || { tail -30 "$tmp/out.txt"; exit 1; }
n=0
for name in $(grep '^%% ' vector_figures.tex | cut -c4-); do
  n=$((n+1))
  pdftocairo -svg -f $n -l $n "$tmp/vector_figures.pdf" "../$name.svg"
  pdfseparate -f $n -l $n "$tmp/vector_figures.pdf" "../$name.pdf"
done
echo "$n figures, pdf at $tmp/vector_figures.pdf"
