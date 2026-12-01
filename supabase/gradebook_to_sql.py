"""Turn the organized gradebook into SQL you paste into Supabase.

    uv run --no-project --with openpyxl python supabase/gradebook_to_sql.py \
        ~/Desktop/terryhonein/MECH230_dynamics/F26/grades/MECH230_F26_gradebook.xlsx --term F26

The gradebook is made by F26/grades/build_gradebook.py. Its formulas are
recalculated in Microsoft Excel (on a temporary copy) so the website shows
exactly what the spreadsheet shows.

Writes <gradebook name>_upload.sql NEXT TO THE GRADEBOOK (not in this repo),
so student grades are never committed to GitHub. Open it, copy all, and run
it in Supabase -> SQL Editor. It replaces every report for that term.
"""

import argparse
import json
import shutil
import subprocess
from pathlib import Path

import openpyxl

MISSING, PARTIAL, PENDING = "F8CBAD", "FFE699", "EDEDED"


def load_recalculated(src: Path):
    # Excel is sandboxed and cannot open the system temp folder, so the
    # temporary copy sits next to the gradebook and is deleted afterwards.
    tmp = src.with_name(f".recalc_{src.name}")
    shutil.copy(src, tmp)
    script = f'''
    tell application "Microsoft Excel"
      set wb to open workbook workbook file name (POSIX file "{tmp.resolve()}" as text)
      calculate full
      save wb
      close wb saving no
    end tell'''
    try:
        res = subprocess.run(["osascript", "-e", script], capture_output=True, text=True)
        if res.returncode:
            raise SystemExit("Excel could not recalculate the gradebook: " + res.stderr.strip())
        return openpyxl.load_workbook(tmp, data_only=True)
    finally:
        tmp.unlink(missing_ok=True)


def fill_of(cell):
    rgb = cell.fill.fgColor.rgb if cell.fill and cell.fill.fill_type == "solid" else None
    return rgb[-6:].upper() if isinstance(rgb, str) else None


def main():
    p = argparse.ArgumentParser()
    p.add_argument("gradebook", type=Path)
    p.add_argument("--term", required=True)
    a = p.parse_args()

    wb = load_recalculated(a.gradebook)
    gb, sc, st = wb["Gradebook"], wb["Scores"], wb["Settings"]

    col = {gb.cell(4, c).value: c for c in range(1, gb.max_column + 1) if gb.cell(4, c).value}
    desc = {k: (gb.cell(5, c).value or "") for k, c in col.items()}
    students = [r for r in range(6, gb.max_row + 1) if gb.cell(r, col["Email"]).value
                and "@" in str(gb.cell(r, col["Email"]).value)]
    mean_row = next(r for r in range(students[-1] + 1, gb.max_row + 1) if gb.cell(r, 4).value == "Mean")

    weights = {st.cell(r, 1).value: st.cell(r, 2).value for r in range(3, 9)}
    n_drop = st["B11"].value

    # Raw Gradescope parts per gradebook slot, from the Scores sheet.
    parts_cols = {}
    for c in range(4, sc.max_column + 1):
        slot = sc.cell(3, c).value
        if slot:
            parts_cols.setdefault(slot, []).append(c)
    score_row = {str(sc.cell(r, 3).value).lower(): r for r in range(4, sc.max_row + 1) if sc.cell(r, 3).value}

    hw_cols = [k for k in col if str(k).startswith("HW") and k != "HW Avg"]
    q_cols = [k for k in col if str(k).startswith("Q") and len(k) == 3]
    exam_cols = ["Midterm I", "Midterm II", "Project", "Final"]
    slot_of = {"Midterm I": "MT1", "Midterm II": "MT2"}

    def num(v):
        return round(float(v), 6) if isinstance(v, (int, float)) else None

    def clean(name):
        return name.replace(" (not graded yet)", "").replace("placeholder", "").strip()

    values = []
    for r in students:
        email = str(gb.cell(r, col["Email"]).value).lower()
        dropped = set(str(gb.cell(r, col["Dropped quizzes"]).value or "").split())

        def item(k):
            cell = gb.cell(r, col[k])
            f = fill_of(cell)
            status = "pending" if f == PENDING else "missing" if f == MISSING else "partial" if f == PARTIAL else "ok"
            out = {"code": k, "name": clean(desc[k]), "pct": None if status == "pending" else num(cell.value),
                   "status": status, "class_mean": num(gb.cell(mean_row, col[k]).value)}
            sr = score_row.get(email)
            slot = slot_of.get(k, k)
            if status != "pending" and sr and slot in parts_cols:
                out["parts"] = [{"name": sc.cell(1, c).value, "score": num(sc.cell(sr, c).value),
                                 "max": num(sc.cell(2, c).value)} for c in parts_cols[slot]]
            return out

        quizzes = []
        for k in q_cols:
            q = item(k)
            q["dropped"] = k in dropped
            quizzes.append(q)
        report = {
            "name": f"{gb.cell(r, col['First Name']).value} {gb.cell(r, col['Last Name']).value}",
            "homework": [item(k) for k in hw_cols],
            "hw_avg": num(gb.cell(r, col["HW Avg"]).value),
            "quizzes": quizzes,
            "quiz_avg": num(gb.cell(r, col["Quiz Avg"]).value),
            "quizzes_graded": gb.cell(r, col["Quizzes graded"]).value,
            "missed_quizzes": gb.cell(r, col["Missed quizzes"]).value,
            "bonus": gb.cell(r, col["Bonus"]).value or 0,
            "n_drop": n_drop,
            "exams": [item(k) for k in exam_cols],
            "course_points": num(gb.cell(r, col["Course points so far"]).value),
            "total": num(gb.cell(r, col["Total so far"]).value),
            "class_total_mean": num(gb.cell(mean_row, col["Total so far"]).value),
            "weights": weights,
            "code_weight": st["B12"].value,
            "anim_weight": st["B13"].value,
        }
        js = json.dumps(report, ensure_ascii=False).replace("'", "''")
        values.append(f"('{a.term}','{email}','{js}'::jsonb)")

    out = a.gradebook.with_name(a.gradebook.stem + "_upload.sql")
    out.write_text(
        f"-- Generated from {a.gradebook.name}: {len(values)} students.\n"
        "begin;\n"
        f"delete from public.grade_reports where term = '{a.term}';\n"
        "insert into public.grade_reports (term, email, report) values\n"
        + ",\n".join(values) + ";\ncommit;\n",
        encoding="utf-8")
    print(f"{len(values)} students -> {out}")


if __name__ == "__main__":
    main()
