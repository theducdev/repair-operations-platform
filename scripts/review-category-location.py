"""Validate a returned Nexthop Category–Location workbook and prepare an import payload."""
import argparse
import json
import re
from collections import Counter
from pathlib import Path

from openpyxl import load_workbook


def rows(sheet, width, last=None):
    for number, cells in enumerate(sheet.iter_rows(min_row=5, max_row=last, max_col=width), 5):
        values = []
        for cell in cells:
            if cell.data_type in {"f", "e"}:
                raise ValueError(f"{sheet.title}!{cell.coordinate}: nhập giá trị văn bản.")
            values.append(str(cell.value).strip() if cell.value is not None else "")
        yield number, values


def inspect_workbook(path, allowed_without_location):
    workbook = load_workbook(path, read_only=True)
    try:
        return inspect_sheets(workbook, allowed_without_location)
    finally:
        workbook.close()


def inspect_sheets(workbook, allowed_without_location):
    issues, final_categories, baseline_categories = [], [], []
    baseline_pairs, final_pairs, pending, notes = [], [], [], []
    decisions = Counter()
    used_codes = {}

    # The supplied sheet has a footer at row 26. Additional Category rows can follow it.
    for index, (source, official, _, note) in rows(workbook["Category NH"], 4):
        if index == 26 or not any((source, official, note)):
            continue
        if note:
            notes.append({"row": f"Category NH!{index}", "note": note})
        if not official:
            issues.append(f"Category NH!B{index}: thiếu tên chính thức.")
            continue
        code = re.match(r"(?:CA|NH)\d+(?=_)", official, re.I)
        if code and code.group().upper() in used_codes:
            issues.append(f"Category NH!B{index}: mã trùng với B{used_codes[code.group().upper()]}.")
        if code:
            used_codes[code.group().upper()] = index
        if any(name.casefold() == official.casefold() for name in final_categories):
            issues.append(f"Category NH!B{index}: tên Category bị trùng.")
        final_categories.append(official)

    for index, (old_category, old_location, new_category, new_location, remove, note) in rows(workbook["Chi tiet"], 6):
        if not any((old_category, old_location, new_category, new_location, remove, note)):
            continue
        if note and note != "Chưa có Location gốc":
            notes.append({"row": f"Chi tiet!{index}", "note": note})
        if not old_category:
            issues.append(f"Chi tiet!A{index}: thiếu Category gốc.")
            continue
        if old_category not in baseline_categories:
            baseline_categories.append(old_category)
        if old_location:
            baseline_pairs.append((old_category, old_location))
        if remove:
            if remove.upper() != "X" or new_category or new_location:
                issues.append(f"Chi tiet!E{index}: X chỉ dùng khi cột C và D đều trống.")
            else:
                decisions["remove"] += 1
        elif new_category:
            target_location = new_location or old_location
            if new_category not in final_categories or not target_location:
                issues.append(f"Chi tiet!C{index}: kiểm tra Category đích và Location.")
            else:
                final_pairs.append((new_category, target_location))
                decisions["map"] += 1
        elif new_location:
            issues.append(f"Chi tiet!C{index}: chọn Category cho Location thay thế.")
        elif old_location or note != "Chưa có Location gốc":
            pending.append(f"Chi tiet!{index}")

    for index, (category, location, note) in rows(workbook["Them moi"], 3):
        if not any((category, location, note)):
            continue
        if note:
            notes.append({"row": f"Them moi!{index}", "note": note})
        if category not in final_categories or not location:
            issues.append(f"Them moi!{index}: kiểm tra Category đích và Location mới.")
        else:
            final_pairs.append((category, location))
            decisions["add"] += 1

    for label, pairs in [("dữ liệu gốc", baseline_pairs), ("dữ liệu đích", final_pairs)]:
        counts = Counter((a.casefold(), b.casefold()) for a, b in pairs)
        issues.extend(f"Cặp trùng trong {label}: {a} / {b}." for (a, b), count in counts.items() if count > 1)
    without_location = [category for category in final_categories if not any(a == category for a, _ in final_pairs)]
    unexpected = set(allowed_without_location).difference(without_location)
    issues.extend(f"Kiểm tra xác nhận Category không có Location: {category}." for category in sorted(unexpected))
    issues.extend(f"Category chưa có Location: {category}." for category in without_location if category not in allowed_without_location)
    if not final_categories or not baseline_categories:
        issues.append("Thiếu danh sách Category gốc hoặc đích.")
    return {
        "baseline": {"categories": baseline_categories, "pairs": baseline_pairs},
        "replacement": {"categories": final_categories, "pairs": final_pairs},
        "decisions": decisions,
        "pending": pending,
        "issues": issues,
        "notes": notes,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--output", type=Path, help="Write JSON only when all rows and categories have been resolved.")
    parser.add_argument("--without-location", action="append", default=[], metavar="CATEGORY",
                        help="Category explicitly approved to have no Location. Repeat as needed.")
    args = parser.parse_args()
    report = inspect_workbook(args.workbook, args.without_location)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if report["pending"] or report["issues"]:
        return 1
    if args.output:
        payload = {key: report[key] for key in ("baseline", "replacement")}
        with args.output.open("x", encoding="utf8") as out:
            json.dump(payload, out, ensure_ascii=False, indent=2)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
